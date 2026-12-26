import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export const pi = Math.PI
export type Parent = T.Object3D
export type Paint = T.Material | string | number
export function group(parent: Parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
export function ink(color: string | number, roughness = 0.52, metalness = 0.1) {
  return new T.MeshStandardMaterial({ color, roughness, metalness })
}
export function flat(color: string | number, opacity = 1) {
  return new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity === 1 })
}
export function mesh(parent: Parent, geo: T.BufferGeometry, mat: Paint, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat instanceof T.Material ? mat : ink(mat))
  m.position.set(x, y, z)
  m.castShadow = m.receiveShadow = !(m.material instanceof T.MeshBasicMaterial)
  parent.add(m)
  return m
}
export function box(p: Parent, m: Paint, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
  return mesh(p, new T.BoxGeometry(w, h, d), m, x, y, z)
}
export function ball(p: Parent, m: Paint, r: number, x = 0, y = 0, z = 0) {
  return mesh(p, new T.SphereGeometry(r, 22, 14), m, x, y, z)
}
export function cyl(p: Parent, m: Paint, r: number, h: number, x = 0, y = 0, z = 0, r2 = r, n = 24) {
  return mesh(p, new T.CylinderGeometry(r, r2, h, n), m, x, y, z)
}
export function ring(p: Parent, m: Paint, r: number, w: number, x = 0, y = 0, z = 0, arc = pi * 2) {
  const o = mesh(p, new T.RingGeometry(r - w, r, 64, 1, -arc / 2, arc), m, x, y, z)
  o.rotation.x = -pi / 2
  return o
}
export type Pen = CanvasRenderingContext2D
export function paint(w: number, h: number, draw: (c: Pen) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
export function plane(p: Parent, map: T.Texture, w: number, h: number, x = 0, y = 0, z = 0, lit = true) {
  const m = lit
    ? new T.MeshStandardMaterial({ map, roughness: 0.74 })
    : new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  return mesh(p, new T.PlaneGeometry(w, h), m, x, y, z)
}
export function glow(p: Parent, color: string, size: number, x = 0, y = 0, z = 0) {
  const map = paint(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.25, '#ffffff60')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
  const s = new T.Sprite(
    new T.SpriteMaterial({ map, color, blending: T.AdditiveBlending, depthWrite: false }),
  )
  p.add(s)
  s.position.set(x, y, z)
  s.scale.setScalar(size)
  return s
}
// 仅合并静态布景中的同材质网格，活动关节保持独立。
export function batch(root: T.Group) {
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert()
  const groups = new Map<string, T.Mesh<T.BufferGeometry, T.Material>[]>()
  root.traverse((m) => {
    if (!(m instanceof T.Mesh) || m.material.map || m.material.transparent) return
    const mat = m.material,
      k = [mat.type, mat.color.getHex(), mat.roughness, mat.metalness].join('-')
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k)!.push(m)
  })
  groups.forEach((all) => {
    if (all.length < 2) return
    const chunks = all.map((m) => {
      const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld))
      m.removeFromParent()
      m.geometry.dispose()
      if (m.material !== all[0].material) m.material.dispose()
      return geo
    })
    mesh(root, mergeGeometries(chunks), all[0].material)
    chunks.forEach((g) => g.dispose())
  })
}
export function clear(root: Parent) {
  root.traverse((o) => {
    if (
      o instanceof T.Mesh ||
      o instanceof T.Sprite ||
      o instanceof T.Points ||
      o instanceof T.LineSegments
    ) {
      o.geometry.dispose()
      o.material.map?.dispose()
      o.material.dispose()
    }
  })
  root.clear()
}
export function rng(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export function poly(c: Pen, points: number[]) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath()
  c.fill()
}
