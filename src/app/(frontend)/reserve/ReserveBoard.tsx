'use client'
import { useMemo, useState } from 'react'
import type { BoardCell } from '@/lib/reservations'
import { addDays } from '@/lib/time'
import { ApplyForm, type ApplyProps } from './ApplyForm'

export type BoardProgram = { id: number; name: string; price: string; unit: string; minutes?: number | null; note?: string | null; img?: string | null; min: number }
type Cell = BoardCell

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토']
const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7))
const label = (day: string) => {
  const d = new Date(`${day}T00:00:00Z`)
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${WEEKDAY[d.getUTCDay()]})`
}
const hour = (t: string) => `${Number(t.slice(0, 2)) > 12 ? Number(t.slice(0, 2)) - 12 : Number(t.slice(0, 2))}시`

function stateOf(c: Cell) {
  if (c.closed) return { key: 'closed', text: '쉬는 날', short: '쉬는 날' }
  if (c.held >= c.capacity) return { key: 'full', text: '마감', short: '마감' }
  if (c.held >= c.min) return { key: 'open', text: `열려요 · ${c.capacity - c.held}자리`, short: `${c.capacity - c.held}자리` }
  if (c.held === 0) return { key: 'empty', text: `${c.min}명 모이면 열려요`, short: '신청 가능' }
  return { key: 'gathering', text: `${c.min - c.held}명 더 모이면 열려요`, short: `${c.min - c.held}명 더` }
}

export function ReserveBoard({
  programs,
  cells,
  times,
  preselect,
  form,
}: {
  programs: BoardProgram[]
  cells: Record<number, Cell[]>
  times: string[]
  preselect?: { program?: number; slot?: number }
  form: Omit<ApplyProps, 'selected'>
}) {
  // a shared link may name a program that is hidden now: fall back to the first one
  const known = programs.some((p) => p.id === preselect?.program)
  const [programId, setProgramId] = useState(known ? preselect!.program! : programs[0]?.id)
  const list = cells[programId] ?? []
  // the fixed session times, plus any other time staff added, so no session is left off the table
  const columns = useMemo(() => [...new Set([...times, ...list.map((c) => c.time)])].sort(), [times, list])
  const pre = list.find((c) => c.id === preselect?.slot)
  const weeks = useMemo(() => [...new Set(list.map((c) => mondayOf(c.day)))], [list])
  const [week, setWeek] = useState(Math.max(0, pre ? weeks.indexOf(mondayOf(pre.day)) : 0))
  const [selected, setSelected] = useState<number | undefined>(pre?.id)
  const monday = weeks[Math.min(week, weeks.length - 1)]
  const program = programs.find((p) => p.id === programId) ?? programs[0]
  const byKey = new Map(list.map((c) => [`${c.day} ${c.time}`, c]))
  const chosen = list.find((c) => c.id === selected)

  const pick = (id: number) => {
    setProgramId(id)
    setSelected(undefined)
    setWeek(0)
  }

  return (
    <>
      <div className="tabs" role="tablist" aria-label="체험 고르기">
        {programs.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={p.id === programId} className="tab" onClick={() => pick(p.id)}>
            {p.img && <img src={p.img} alt="" width={160} height={120} />}
            <span className="tab__name">{p.name}</span>
            <span className="tab__price">
              <small>{p.unit}</small> {p.price}
            </span>
          </button>
        ))}
      </div>

      <div className="board">
        <div className="board__head">
          <h3>
            {program.name} 예약 현황 <small>{[program.minutes ? `${program.minutes}분` : null, program.note].filter(Boolean).join(' · ')}</small>
          </h3>
          <div className="weeknav">
            <button type="button" className="btn btn--ghost" onClick={() => setWeek((w) => Math.max(0, w - 1))} disabled={week === 0} aria-label="이전 주">
              ‹
            </button>
            <span>{monday ? `${label(monday).replace(/ \(.\)/, '')} 주` : ''}</span>
            <button type="button" className="btn btn--ghost" onClick={() => setWeek((w) => Math.min(weeks.length - 1, w + 1))} disabled={week >= weeks.length - 1} aria-label="다음 주">
              ›
            </button>
          </div>
        </div>

        <table className="timetable">
          <thead>
            <tr>
              <th scope="col">날짜</th>
              {columns.map((t) => (
                <th scope="col" key={t}>
                  {hour(t)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {monday &&
              Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((day) => {
                const row = columns.map((t) => byKey.get(`${day} ${t}`))
                const none = row.every((c) => !c)
                const isMonday = new Date(`${day}T00:00:00Z`).getUTCDay() === 1
                return (
                  <tr key={day} className={none ? 'is-off' : ''}>
                    <th scope="row">{label(day)}</th>
                    {none ? (
                      <td colSpan={columns.length} className="off">
                        {isMonday ? '월요일은 쉽니다' : '예약할 수 없는 날'}
                      </td>
                    ) : (
                      row.map((c, i) => {
                        if (!c) return <td key={i} className="off">-</td>
                        const st = stateOf(c)
                        const disabled = st.key === 'full' || st.key === 'closed'
                        return (
                          <td key={c.id}>
                            <button
                              type="button"
                              className={`cell cell--${st.key}${selected === c.id ? ' is-picked' : ''}`}
                              disabled={disabled}
                              aria-pressed={selected === c.id}
                              aria-label={`${label(day)} ${hour(c.time)}, ${c.held}명 신청, 정원 ${c.capacity}명, ${st.text}`}
                              onClick={() => setSelected(c.id)}
                            >
                              <span className="cell__count">
                                {c.held}
                                <small>/{c.capacity}명</small>
                              </span>
                              {c.capacity > 0 && (
                                <span className="cell__bar">
                                  <i style={{ width: `${Math.min(100, (c.held / c.capacity) * 100)}%` }} />
                                  <em style={{ left: `${Math.min(100, (c.min / c.capacity) * 100)}%` }} />
                                </span>
                              )}
                              <span className="cell__state">
                                <span className="long">{st.text}</span>
                                <span className="short" aria-hidden="true">
                                  {st.short}
                                </span>
                              </span>
                            </button>
                          </td>
                        )
                      })
                    )}
                  </tr>
                )
              })}
          </tbody>
        </table>
        <ul className="legend" aria-label="표 읽는 법">
          <li><i className="lg lg--empty" />아직 신청 없음</li>
          <li><i className="lg lg--gathering" />모이는 중</li>
          <li><i className="lg lg--open" />열림 (최소 인원 넘음)</li>
          <li><i className="lg lg--full" />마감</li>
          <li><i className="lg lg--min" />막대의 세로줄 = 여는 최소 인원</li>
        </ul>
      </div>

      <ApplyForm
        {...form}
        selected={
          chosen && {
            id: chosen.id,
            programId,
            text: `${program.name} · ${label(chosen.day)} ${hour(chosen.time)}`,
            held: chosen.held,
            min: chosen.min,
          }
        }
      />
    </>
  )
}
