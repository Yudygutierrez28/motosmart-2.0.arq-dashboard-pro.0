import React from 'react'

export function DataTable({ rows }) {
  return (
    <div className="tableWrap">
      <table className="table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Marca</th>
            <th>Modelo</th>
            <th style={{ textAlign: 'right' }}>Cilindraje (cc)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id}>
              <td className="mono">{m.id}</td>
              <td>{m.marca}</td>
              <td>{m.modelo}</td>
              <td style={{ textAlign: 'right' }} className="mono">{m.cilindraje}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
