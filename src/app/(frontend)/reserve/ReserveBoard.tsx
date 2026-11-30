'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { BoardCell } from '@/lib/reservations'
import { addDays } from '@/lib/time'
import { ApplyForm, type ApplyProps } from './ApplyForm'

export type BoardProgram = { id: number; name: string; price: string; unit: string; minutes?: number | null; note?: string | null; img?: string | null; min: number; times: string[] }
type Cell = BoardCell

const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토']
const mondayOf = (day: string) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7))
const label = (day: string) => {
  const d = new Date(`${day}T00:00:00Z`)
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${WEEKDAY[d.getUTCDay()]})`
}
export const hour = (t: string) => {
  const h = Number(t.slice(0, 2))
  return `${h > 12 ? h - 12 : h}시${t.slice(3) === '00' ? '' : ' 반'}`
}

function stateOf(c: Cell) {
  if (c.closed) return { key: 'closed', text: '휴무', short: '휴무' }
  if (c.blocked || c.held >= c.capacity) return { key: 'full', text: '마감', short: '마감' }
  if (c.held >= c.min) return { key: 'open', text: `${c.capacity - c.held}자리 남음`, short: `${c.capacity - c.held}자리` }
  if (c.held === 0) return { key: 'empty', text: `최소 ${c.min}명`, short: '예약 가능' }
  return { key: 'gathering', text: `${c.min - c.held}명 더 모이면 진행`, short: `${c.min - c.held}명 더` }
}

/** One table for every program: dates down, session times across. Each time is usually one program. */
export function ReserveBoard({
  programs,
  cells,
  preselect,
  form,
}: {
  programs: BoardProgram[]
  cells: Cell[]
  preselect?: { program?: number; slot?: number }
  form: Omit<ApplyProps, 'selected'>
}) {
  const byId = new Map(programs.map((p) => [p.id, p]))
  const columns = useMemo(() => [...new Set(cells.map((c) => c.time))].sort(), [cells])
  // the programs running at each time, for the column head
  const heads = useMemo(() => new Map(columns.map((t) => [t, [...new Set(cells.filter((c) => c.time === t).map((c) => c.programId))]])), [columns, cells])
  const pre = cells.find((c) => c.id === preselect?.slot)
  const weeks = useMemo(() => [...new Set(cells.map((c) => mondayOf(c.day)))].sort(), [cells])
  const [week, setWeek] = useState(Math.max(0, pre ? weeks.indexOf(mondayOf(pre.day)) : 0))
  const [selected, setSelected] = useState<number | undefined>(pre && stateOf(pre).key !== 'full' ? pre.id : undefined)
  const monday = weeks[Math.min(week, weeks.length - 1)]
  const byKey = new Map<string, Cell[]>()
  for (const c of cells) byKey.set(`${c.day} ${c.time}`, [...(byKey.get(`${c.day} ${c.time}`) ?? []), c])
  const chosen = cells.find((c) => c.id === selected)
  const chosenProgram = chosen && byId.get(chosen.programId)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (selected && !d.open) d.showModal()
    if (!selected && d.open) d.close()
  }, [selected])

  return (
    <>
      <ul className="lineup">
        {programs.map((p) => (
          <li key={p.id} className={preselect?.program === p.id ? 'is-focus' : ''}>
            {p.img && <img src={p.img} alt="" width={160} height={120} />}
            <span>
              <b>{p.name}</b>
              <span className="lineup__when">{p.times.length ? `화~일 ${p.times.map(hour).join(' · ')}` : '회차 표 참고'}</span>
              <span className="lineup__price">
                <small>{p.unit}</small> {p.price}
                {p.minutes ? ` · ${p.minutes}분` : ''}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <div className="board">
        <div className="board__head">
          <h3>예약 현황</h3>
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
              {columns.map((t) => {
                const ids = heads.get(t) ?? []
                return (
                  <th scope="col" key={t} className={ids.includes(preselect?.program ?? -1) ? 'is-focus' : ''}>
                    {hour(t)}
                    <small>{ids.map((id) => byId.get(id)?.name.replace(' 만들기', '')).join(' · ')}</small>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {monday &&
              Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((day) => {
                const row = columns.map((t) => byKey.get(`${day} ${t}`) ?? [])
                const none = row.every((c) => !c.length)
                const isMonday = new Date(`${day}T00:00:00Z`).getUTCDay() === 1
                return (
                  <tr key={day} className={none ? 'is-off' : ''}>
                    <th scope="row">{label(day)}</th>
                    {none ? (
                      <td colSpan={columns.length} className="off">
                        {isMonday ? '월요일 휴무' : '예약할 수 없는 날'}
                      </td>
                    ) : (
                      row.map((list, i) => (
                        <td key={i} className={list.length ? '' : 'off'}>
                          {list.length
                            ? list.map((c) => {
                                const st = stateOf(c)
                                const p = byId.get(c.programId)
                                const disabled = st.key === 'full' || st.key === 'closed'
                                return (
                                  <button
                                    key={c.id}
                                    type="button"
                                    className={`cell cell--${st.key}${selected === c.id ? ' is-picked' : ''}`}
                                    disabled={disabled}
                                    aria-label={`${p?.name} ${label(day)} ${hour(c.time)}, ${c.held}명 예약, 정원 ${c.capacity}명, ${st.text}`}
                                    onClick={() => setSelected(c.id)}
                                  >
                                    {(heads.get(c.time)?.length ?? 0) > 1 && <span className="cell__prog">{p?.name.replace(' 만들기', '')}</span>}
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
                                )
                              })
                            : '-'}
                        </td>
                      ))
                    )}
                  </tr>
                )
              })}
          </tbody>
        </table>
        <ul className="legend" aria-label="표 읽는 법">
          <li><i className="lg lg--empty" />예약 가능</li>
          <li><i className="lg lg--gathering" />모이는 중</li>
          <li><i className="lg lg--open" />최소 인원 넘음</li>
          <li><i className="lg lg--full" />마감</li>
          <li><i className="lg lg--min" />막대의 세로줄 = 최소 인원</li>
        </ul>
      </div>

      <dialog ref={dialog} className="modal" aria-labelledby="modal-title" onClose={() => setSelected(undefined)} onClick={(e) => e.target === e.currentTarget && setSelected(undefined)}>
        <div className="modal__body">
          <div className="modal__head">
            <h2 id="modal-title">{chosenProgram ? `${chosenProgram.name} 예약` : '체험 예약'}</h2>
            <button type="button" className="modal__close" aria-label="닫기" onClick={() => setSelected(undefined)}>
              ×
            </button>
          </div>
          {chosen && chosenProgram && (
            <ApplyForm
              key={chosen.id}
              {...form}
              selected={{
                id: chosen.id,
                programId: chosen.programId,
                text: `${chosenProgram.name} · ${label(chosen.day)} ${hour(chosen.time)}`,
                held: chosen.held,
                min: chosen.min,
                price: `${chosenProgram.unit} ${chosenProgram.price}`,
              }}
            />
          )}
        </div>
      </dialog>
    </>
  )
}
