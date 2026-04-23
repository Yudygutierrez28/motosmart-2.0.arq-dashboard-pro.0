import React, { useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  Database,
  Plus,
  RefreshCcw,
  Search,
  Tag,
  Wrench,
  Menu,
  X,
  ChevronRight,
  Filter,
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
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
      setError('No pude cargar las motos. Verifica que el backend y la base de datos estén arriba.')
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

function normalizarSeccion(seccion) {
  const nombres = {
    analitica: 'Analítica',
    datos: 'Datos',
    operacion: 'Operación',
  }
  return nombres[seccion] || 'Dashboard'
}

function cumpleRango(cilindraje, rango) {
  const cc = Number(cilindraje)
  if (!Number.isFinite(cc)) return rango === 'todos'

  switch (rango) {
    case 'bajo':
      return cc <= 150
    case 'medio':
      return cc >= 151 && cc <= 300
    case 'alto':
      return cc >= 301 && cc <= 600
    case 'premium':
      return cc >= 601
    default:
      return true
  }
}

export default function App() {
  const { motos, loading, error, refresh, setError } = useMotos()

  const [q, setQ] = useState('')
  const [openCreate, setOpenCreate] = useState(false)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState('')
  const [seccionActiva, setSeccionActiva] = useState('analitica')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [marcaFiltro, setMarcaFiltro] = useState('todas')
  const [rangoFiltro, setRangoFiltro] = useState('todos')

  const [form, setForm] = useState({
    marca: '',
    modelo: '',
    cilindraje: '',
  })

  const marcasDisponibles = useMemo(() => {
    return Array.from(
      new Set(
        motos
          .map((m) => String(m.marca ?? '').trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b))
  }, [motos])

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()

    return motos.filter((m) => {
      const matchTexto =
        !s ||
        String(m.marca ?? '').toLowerCase().includes(s) ||
        String(m.modelo ?? '').toLowerCase().includes(s) ||
        String(m.cilindraje ?? '').toLowerCase().includes(s)

      const matchMarca =
        marcaFiltro === 'todas' ||
        String(m.marca ?? '').trim().toLowerCase() === marcaFiltro.toLowerCase()

      const matchRango = cumpleRango(m.cilindraje, rangoFiltro)

      return matchTexto && matchMarca && matchRango
    })
  }, [motos, q, marcaFiltro, rangoFiltro])

  const total = filtered.length

  const marcas = useMemo(() => {
    return groupCount(filtered, (m) => m.marca || 'Sin marca')
      .sort((a, b) => b.value - a.value)
      .slice(0, 8)
      .map((d) => ({ marca: d.name, cantidad: d.value }))
  }, [filtered])

  const cilindrajes = useMemo(() => {
    const nums = filtered
      .map((m) => Number(m.cilindraje))
      .filter((n) => Number.isFinite(n))

    const avg = nums.length
      ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length)
      : 0

    const max = nums.length ? Math.max(...nums) : 0
    const min = nums.length ? Math.min(...nums) : 0

    return { avg, max, min }
  }, [filtered])

  const pieData = useMemo(() => {
    const buckets = [
      { name: '≤150', test: (x) => x <= 150 },
      { name: '151–300', test: (x) => x >= 151 && x <= 300 },
      { name: '301–600', test: (x) => x >= 301 && x <= 600 },
      { name: '601+', test: (x) => x >= 601 },
    ]

    const nums = filtered
      .map((m) => Number(m.cilindraje))
      .filter((n) => Number.isFinite(n))

    const out = buckets.map((b) => ({
      name: b.name,
      value: nums.filter(b.test).length,
    }))

    return out.filter((x) => x.value > 0)
  }, [filtered])

  async function createMoto(e) {
    e.preventDefault()

    const marca = form.marca.trim().toUpperCase()
    const modelo = form.modelo.trim()
    const cilindraje = Number(form.cilindraje)

    const existe = motos.some(
      (m) =>
        String(m.marca ?? '').toLowerCase() === marca.toLowerCase() &&
        String(m.modelo ?? '').toLowerCase() === modelo.toLowerCase()
    )

    if (existe) {
      setError('⚠️ Esta moto ya está registrada.')
      return
    }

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

  function cambiarSeccion(seccion) {
    setSeccionActiva(seccion)
    setSidebarOpen(false)
  }

  const navItems = [
    { key: 'analitica', label: 'Analítica', icon: <BarChart3 size={18} /> },
    { key: 'datos', label: 'Datos', icon: <Database size={18} /> },
    { key: 'operacion', label: 'Operación', icon: <Wrench size={18} /> },
  ]

  return (
    <div className="appShell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="logo">MS</div>
          <div>
            <div className="brandName">MotoSmart</div>
            <div className="brandSub">Dashboard responsivo</div>
          </div>

          <button
            className="iconBtn mobileOnly"
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Cerrar menú"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="nav">
          {navItems.map((item) => (
            <button
              key={item.key}
              className={`navItem ${seccionActiva === item.key ? 'active' : ''}`}
              onClick={() => cambiarSeccion(item.key)}
              type="button"
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebarBlock">
          <div className="sidebarTitle">Accesos rápidos</div>
          <button className="quickLink" type="button" onClick={() => setOpenCreate(true)}>
            <Plus size={16} />
            Registrar moto
          </button>
          <button className="quickLink" type="button" onClick={refresh}>
            <RefreshCcw size={16} />
            Actualizar API
          </button>
        </div>

        <div className="sidebarFoot">
          <div className="pill">
            <Tag size={16} />
            Microservicios + Docker + K8s
          </div>
          <div className="small">
            Endpoint principal: <span className="mono">/api/motos</span>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <button
          className="backdrop"
          type="button"
          aria-label="Cerrar menú lateral"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <main className="main">
        <header className="topbar">
          <div className="topbarLeft">
            <button
              className="iconBtn mobileOnly"
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menú"
            >
              <Menu size={18} />
            </button>

            <div>
              <div className="title">Panel de control</div>
              <div className="subtitle">Inventario de motos · API + MySQL</div>
            </div>
          </div>

          <div className="topbarActions">
            <button className="btn ghost" onClick={refresh} type="button">
              <RefreshCcw size={16} />
              {loading ? 'Cargando…' : 'Refrescar'}
            </button>

            <button className="btn" onClick={() => setOpenCreate(true)} type="button">
              <Plus size={16} />
              Nueva moto
            </button>
          </div>
        </header>

        <div className="breadcrumb">
          <span>Inicio</span>
          <ChevronRight size={14} />
          <span>Dashboard</span>
          <ChevronRight size={14} />
          <span className="current">{normalizarSeccion(seccionActiva)}</span>
        </div>

        <section className="toolbar panelLite">
          <div className="toolbarSearch search">
            <Search size={16} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar marca, modelo o cilindraje"
            />
          </div>

          <div className="filterGroup">
            <div className="filterLabel">
              <Filter size={15} />
              Filtros
            </div>

            <select
              value={marcaFiltro}
              onChange={(e) => setMarcaFiltro(e.target.value)}
              className="select"
            >
              <option value="todas">Todas las marcas</option>
              {marcasDisponibles.map((marca) => (
                <option key={marca} value={marca}>
                  {marca}
                </option>
              ))}
            </select>

            <select
              value={rangoFiltro}
              onChange={(e) => setRangoFiltro(e.target.value)}
              className="select"
            >
              <option value="todos">Todos los rangos</option>
              <option value="bajo">≤ 150 cc</option>
              <option value="medio">151 - 300 cc</option>
              <option value="alto">301 - 600 cc</option>
              <option value="premium">601+ cc</option>
            </select>
          </div>
        </section>

        {error && <div className="alert error">{error}</div>}
        {success && <div className="alert success">{success}</div>}

        <section className="gridStats">
          <Card
            title="Total motos"
            value={total}
            hint="Resultados según filtros activos"
            icon={<Database size={22} />}
          />
          <Card
            title="Promedio cilindrada"
            value={`${cilindrajes.avg} cc`}
            hint={`Mínimo: ${cilindrajes.min} cc`}
            icon={<BarChart3 size={22} />}
          />
          <Card
            title="Cilindraje máximo"
            value={`${cilindrajes.max} cc`}
            hint="Mayor valor del listado actual"
            icon={<Wrench size={22} />}
          />
          <Card
            title="Marcas visibles"
            value={marcasDisponibles.length}
            hint="Opciones encontradas en inventario"
            icon={<Tag size={22} />}
          />
        </section>

        {seccionActiva === 'analitica' && (
          <section className="contentGrid">
            <div className="panel">
              <div className="panelHead">
                <div>
                  <div className="panelTitle">Top marcas</div>
                  <div className="panelHint">Jerarquía de marcas por cantidad registrada</div>
                </div>
              </div>

              <div className="panelBody">
                <div className="chartBox">
                  {marcas.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={marcas}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="marca" tickMargin={8} />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="cantidad" />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="empty">No hay datos para mostrar.</div>
                  )}
                </div>
              </div>
            </div>

            <div className="panel">
              <div className="panelHead">
                <div>
                  <div className="panelTitle">Distribución por cilindraje</div>
                  <div className="panelHint">Faceta visual por rangos</div>
                </div>
              </div>

              <div className="panelBody">
                <div className="chartBox">
                  {pieData.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Tooltip />
                        <Pie
                          data={pieData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={50}
                          outerRadius={88}
                        >
                          {pieData.map((_, idx) => (
                            <Cell key={idx} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="empty">No hay rangos de cilindraje disponibles.</div>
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
        )}

        {seccionActiva === 'datos' && (
          <section className="panel">
            <div className="panelHead">
              <div>
                <div className="panelTitle">Listado de motos</div>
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
              ) : filtered.length ? (
                <DataTable rows={filtered} />
              ) : (
                <div className="empty">No hay resultados con los filtros actuales.</div>
              )}
            </div>
          </section>
        )}

        {seccionActiva === 'operacion' && (
          <section className="panel">
            <div className="panelHead">
              <div>
                <div className="panelTitle">Operación del sistema</div>
                <div className="panelHint">Acciones principales del dashboard</div>
              </div>
            </div>

            <div className="panelBody">
              <div className="gridStats">
                <Card
                  title="Crear nueva moto"
                  value="POST"
                  hint="Abre el formulario de registro"
                  icon={<Plus size={22} />}
                />
                <Card
                  title="Actualizar datos"
                  value="GET"
                  hint="Consulta de nuevo la API"
                  icon={<RefreshCcw size={22} />}
                />
                <Card
                  title="Filtro de búsqueda"
                  value={q ? `"${q}"` : 'Ninguno'}
                  hint="Texto activo en búsqueda"
                  icon={<Search size={22} />}
                />
                <Card
                  title="Marca filtrada"
                  value={marcaFiltro === 'todas' ? 'Todas' : marcaFiltro}
                  hint="Faceta actual por marca"
                  icon={<Filter size={22} />}
                />
              </div>

              <div className="ctaRow">
                <button className="btn" onClick={() => setOpenCreate(true)} type="button">
                  <Plus size={16} />
                  Registrar nueva moto
                </button>
              </div>
            </div>
          </section>
        )}

        <Modal
          open={openCreate}
          title="Crear moto"
          onClose={() => !saving && setOpenCreate(false)}
        >
          <form className="form" onSubmit={createMoto}>
            <div className="row">
              <label>Marca</label>
              <input
                value={form.marca}
                onChange={(e) => setForm((f) => ({ ...f, marca: e.target.value }))}
                placeholder="Ej: Yamaha"
              />
            </div>

            <div className="row">
              <label>Modelo</label>
              <input
                value={form.modelo}
                onChange={(e) => setForm((f) => ({ ...f, modelo: e.target.value }))}
                placeholder="Ej: MT-07"
              />
            </div>

            <div className="row">
              <label>Cilindraje (cc)</label>
              <input
                type="number"
                value={form.cilindraje}
                onChange={(e) => setForm((f) => ({ ...f, cilindraje: e.target.value }))}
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