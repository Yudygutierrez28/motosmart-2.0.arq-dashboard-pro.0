import React, { useEffect, useMemo, useState } from 'react'
import { BarChart3, Database, Plus, RefreshCcw, Search, Tag, Wrench } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell } from 'recharts'
import { Card } from './components/Card.jsx'
import { DataTable } from './components/DataTable.jsx'
import { Modal } from './components/Modal.jsx'

const API = '' // nginx proxy: /api -> backend

function useMotos() {
  const [motos, setMotos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function refresh() {
    try {
      setError('')
      setLoading(true)
      const r = await fetch(`${API}/api/motos`)
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const data = await r.json()
      setMotos(Array.isArray(data) ? data : [])
    } catch (e) {
      setError('No pude cargar las motos. Verifica que el backend y la DB estén arriba.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  return { motos, loading, error, refresh, setError }
}

function groupCount(items, keyFn) {
  const map = new Map()
  for (const it of items) {
    const k = keyFn(it)
    map.set(k, (map.get(k) || 0) + 1)
  }
  return Array.from(map.entries()).map(([name, value]) => ({ name, value }))
}

export default function App() {
  const { motos, loading, error, refresh, setError } = useMotos()

  const [q, setQ] = useState('')
  const [openCreate, setOpenCreate] = useState(false)
  const [form, setForm] = useState({ marca: '', modelo: '', cilindraje: '' })
  const [saving, setSaving] = useState(false)
  const [seccionActiva, setSeccionActiva] = useState('analitica')
  const [success, setSuccess] = useState('')

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return motos
    return motos.filter(m =>
      String(m.marca ?? '').toLowerCase().includes(s) ||
      String(m.modelo ?? '').toLowerCase().includes(s) ||
      String(m.cilindraje ?? '').toLowerCase().includes(s)
    )
  }, [motos, q])

  // Todo lo visual ahora usa filtered para que la búsqueda sí afecte dashboard completo
  const total = filtered.length

  const marcas = useMemo(() => {
    return groupCount(filtered, m => m.marca || 'Sin marca')
      .sort((a, b) => b.value - a.value)
      .slice(0, 8)
      .map(d => ({ marca: d.name, cantidad: d.value }))
  }, [filtered])

  const cilindrajes = useMemo(() => {
    const nums = filtered.map(m => Number(m.cilindraje)).filter(n => Number.isFinite(n))
    const avg = nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : 0
    const max = nums.length ? Math.max(...nums) : 0
    return { avg, max }
  }, [filtered])

  const pieData = useMemo(() => {
    const buckets = [
      { name: '≤150', test: (x) => x <= 150 },
      { name: '151–300', test: (x) => x >= 151 && x <= 300 },
      { name: '301–600', test: (x) => x >= 301 && x <= 600 },
      { name: '601–900', test: (x) => x >= 601 && x <= 900 },
      { name: '≥901', test: (x) => x >= 901 },
    ]

    const nums = filtered.map(m => Number(m.cilindraje)).filter(n => Number.isFinite(n))
    const out = buckets.map(b => ({ name: b.name, value: nums.filter(b.test).length }))
    return out.filter(x => x.value > 0)
  }, [filtered])



  async function createMoto(e) {
    e.preventDefault()

    const marca = form.marca.trim().toUpperCase()
    const modelo = form.modelo.trim()
    const cilindraje = Number(form.cilindraje)
    

    const existe = motos.some(m =>
    m.marca.toLowerCase() === marca.toLowerCase() &&
    m.modelo.toLowerCase() === modelo.toLowerCase()
    )

if (existe) {
  setError('⚠️ Esta moto ya está registrada.')
  return
}

    // 🔴 VALIDACIONES
    if (!marca || !modelo) {
      setError('⚠️ Marca y modelo son obligatorios.')
      return
    }

    if (!Number.isFinite(cilindraje) || cilindraje <= 0) {
      setError('⚠️ El cilindraje debe ser válido.')
      return
    }

    try {
      setSaving(true)
      setError('')
      setSuccess('')

      const r = await fetch(`${API}/api/motos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ marca, modelo, cilindraje }),
      })

      if (!r.ok) throw new Error()

      // 🟢 MENSAJE DE ÉXITO
      setSuccess('✅ Moto creada correctamente')

      setOpenCreate(false)
      setForm({ marca: '', modelo: '', cilindraje: '' })
      await refresh()

    } catch {
      setError('❌ Error al guardar la moto.')
    } finally {
      setSaving(false)
    }
  }



  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="logo">MS</div>
          <div>
            <div className="brandName">MotoSmart</div>
            <div className="brandSub">Dashboard</div>
          </div>
        </div>

        <div className="nav">
          <button
            className={`navItem ${seccionActiva === 'analitica' ? 'active' : ''}`}
            onClick={() => setSeccionActiva('analitica')}
            type="button"
          >
            <BarChart3 size={18} /> Analítica
          </button>

          <button
            className={`navItem ${seccionActiva === 'datos' ? 'active' : ''}`}
            onClick={() => setSeccionActiva('datos')}
            type="button"
          >
            <Database size={18} /> API / Datos
          </button>

          <button
            className={`navItem ${seccionActiva === 'operacion' ? 'active' : ''}`}
            onClick={() => setSeccionActiva('operacion')}
            type="button"
          >
            <Wrench size={18} /> Operación
          </button>
        </div>

        <div className="sidebarFoot">
          <div className="pill"><Tag size={16} /> Microservicios + Docker + K8s</div>
          <div className="small">Consejo: usa <span className="mono">docker-compose up --build</span></div>
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <div>
            <div className="title">Panel de control</div>
            <div className="subtitle">Inventario de motos (API + MySQL)</div>
          </div>

          <div className="actions">
            <div className="search">
              <Search size={16} />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar marca / modelo / cc…"
              />
            </div>

            <button className="btn ghost" onClick={refresh} title="Refrescar" type="button">
              <RefreshCcw size={16} />
              {loading ? 'Cargando…' : 'Refrescar'}
            </button>

            <button className="btn" onClick={() => setOpenCreate(true)} type="button">
              <Plus size={16} />
              Nueva moto
            </button>
          </div>
        </div>

        {error && <div className="alert error">{error}</div>}
        {success && <div className="alert success">{success}</div>}

        {/* SECCIÓN ANALÍTICA */}
        {seccionActiva === 'analitica' && (
          <>
            <section className="grid">
              <Card
                title="Total motos"
                value={total}
                hint="Registros según filtro actual"
                icon={<Database size={22} />}
              />
              <Card
                title="Promedio cilindrada"
                value={`${cilindrajes.avg} cc`}
                hint={`Máximo: ${cilindrajes.max} cc`}
                icon={<BarChart3 size={22} />}
              />
              <Card
                title="Marcas (top)"
                value={marcas.length}
                hint="Top 8 por cantidad"
                icon={<Tag size={22} />}
              />
            </section>

            <section className="panels">
              <div className="panel">
                <div className="panelHead">
                  <div className="panelTitle">Top marcas</div>
                  <div className="panelHint">Cantidad de motos por marca</div>
                </div>
                <div className="panelBody">
                  <div className="chartBox">
                    {marcas.length ? (
                      <ResponsiveContainer>
                        <BarChart data={marcas}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="marca" tickMargin={8} />
                          <YAxis allowDecimals={false} />
                          <Tooltip />
                          <Bar dataKey="cantidad" />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="empty"> No hay datos. Agrega motos o cambia el filtro.</div>
                    )}
                  </div>
                </div>
              </div>

              <div className="panel">
                <div className="panelHead">
                  <div className="panelTitle">Distribución por rango de cilindraje (cc)</div>
                  <div className="panelHint">Segmentación rápida</div>
                </div>
                <div className="panelBody">
                  <div className="chartBox">
                    {pieData.length ? (
                      <ResponsiveContainer>
                        <PieChart>
                          <Tooltip />
                          <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90}>
                            {pieData.map((_, idx) => (
                              <Cell key={idx} />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="empty">
                        Aún no hay cilindrajes para graficar. Inserta datos o cambia el filtro.
                      </div>
                    )}
                  </div>

                  <div className="legend">
                    {pieData.map((d) => (
                      <div key={d.name} className="legendRow">
                        <div className="dot" />
                        <div className="legendName">{d.name}</div>
                        <div className="legendValue mono">{d.value}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        {/* SECCIÓN DATOS */}
        {seccionActiva === 'datos' && (
          <section className="panel">
            <div className="panelHead">
              <div>
                <div className="panelTitle">Listado</div>
                <div className="panelHint">
                  {loading ? 'Refrescando datos…' : `${filtered.length} resultados`}
                </div>
              </div>
              <div className="panelRight">
                <div className="chip">GET <span className="mono">/api/motos</span></div>
                <div className="chip">POST <span className="mono">/api/motos</span></div>
              </div>
            </div>
            <div className="panelBody">
              {loading ? (
                <div className="empty">Cargando…</div>
              ) : (
                filtered.length
                  ? <DataTable rows={filtered} />
                  : <div className="empty">🚫 No hay resultados para "{q}"</div>
              )}
            </div>
          </section>
        )}

        {/* SECCIÓN OPERACIÓN */}
        {seccionActiva === 'operacion' && (
          <section className="panel">
            <div className="panelHead">
              <div>
                <div className="panelTitle">Operación del sistema</div>
                <div className="panelHint">Acciones principales del dashboard</div>
              </div>
            </div>

            <div className="panelBody">
              <div className="grid">
                <Card
                  title="Crear nueva moto"
                  value="POST"
                  hint="Abre el formulario de registro"
                  icon={<Plus size={22} />}
                />
                <Card
                  title="Actualizar datos"
                  value="GET"
                  hint="Consulta nuevamente la API"
                  icon={<RefreshCcw size={22} />}
                />
                <Card
                  title="Filtro activo"
                  value={q ? `"${q}"` : 'Ninguno'}
                  hint="Búsqueda aplicada sobre la vista"
                  icon={<Search size={22} />}
                />
              </div>

              <div style={{ marginTop: '16px' }}>
                <button className="btn" onClick={() => setOpenCreate(true)} type="button">
                  <Plus size={16} />
                  Nueva moto
                </button>
              </div>
            </div>
          </section>
        )}

        <Modal open={openCreate} title="Crear moto" onClose={() => !saving && setOpenCreate(false)}>
          <form className="form" onSubmit={createMoto}>
            <div className="row">
              <label>Marca</label>
              <input
                value={form.marca}
                onChange={(e) => setForm(f => ({ ...f, marca: e.target.value }))}
                placeholder="Ej: Yamaha"
              />
            </div>

            <div className="row">
              <label>Modelo</label>
              <input
                value={form.modelo}
                onChange={(e) => setForm(f => ({ ...f, modelo: e.target.value }))}
                placeholder="Ej: MT-07"
              />
            </div>

            <div className="row">
              <label>Cilindraje (cc)</label>
              <input
                type="number"
                value={form.cilindraje}
                onChange={(e) => setForm(f => ({ ...f, cilindraje: e.target.value }))}
                placeholder="Ej: 689"
              />
            </div>

            <div className="formActions">
              <button
                type="button"
                className="btn ghost"
                onClick={() => setOpenCreate(false)}
                disabled={saving}
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="btn"
                disabled={
                  saving ||
                  !form.marca.trim() ||
                  !form.modelo.trim() ||
                  !form.cilindraje
                }
              >
                {saving ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          </form>
        </Modal>
      </main>
    </div>
  )
}
