import React from 'react'

export function Card({ title, value, hint, icon }) {
  return (
    <div className="card">
      <div className="cardHead">
        <div>
          <div className="cardTitle">{title}</div>
          <div className="cardValue">{value}</div>
          {hint ? <div className="cardHint">{hint}</div> : null}
        </div>
        {icon ? <div className="cardIcon">{icon}</div> : null}
      </div>
    </div>
  )
}
