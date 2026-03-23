import { useMemo, useState } from 'react'
import './App.css'
import {
  EVENT_PALETTE,
  type EventCategory,
  INTERNATIONAL_EVENTS,
  type WorldEvent,
} from './data/events'

type CalendarDay = {
  date: Date
  isCurrentMonth: boolean
  isToday: boolean
  key: string
  events: WorldEventWithDate[]
}

type WorldEventWithDate = WorldEvent & { date: Date; tone: string }

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const startOfDay = (date: Date) => {
  const clone = new Date(date)
  clone.setHours(0, 0, 0, 0)
  return clone
}

const formatKey = (date: Date) => date.toISOString().slice(0, 10)

const resolveDate = (year: number, event: WorldEvent) => {
  if (event.rule?.type === 'nth-weekday') {
    const { month, nth, weekday } = event.rule
    const first = new Date(year, month - 1, 1)
    const offset = (weekday - first.getDay() + 7) % 7
    const day = 1 + offset + (nth - 1) * 7
    return new Date(year, month - 1, day)
  }

  if (event.rule?.type === 'last-weekday') {
    const { month, weekday } = event.rule
    const last = new Date(year, month, 0) // last day of month
    const offset = (last.getDay() - weekday + 7) % 7
    return new Date(year, month - 1, last.getDate() - offset)
  }

  if (event.month && event.day) {
    return new Date(year, event.month - 1, event.day)
  }

  // fallback to today if data missing
  return startOfDay(new Date())
}

const hydrateEvents = (year: number, events: WorldEvent[]): WorldEventWithDate[] =>
  events.map((event) => ({
    ...event,
    tone: EVENT_PALETTE[event.category],
    date: resolveDate(year, event),
  }))

const computeUpcoming30Days = (today: Date, events: WorldEvent[]): WorldEventWithDate[] => {
  const start = startOfDay(today)
  const horizon = new Date(start)
  horizon.setDate(horizon.getDate() + 30)

  return events
    .map((event) => {
      let date = resolveDate(start.getFullYear(), event)
      if (date < start) {
        date = resolveDate(start.getFullYear() + 1, event)
      }
      return { ...event, tone: EVENT_PALETTE[event.category], date }
    })
    .filter((event) => event.date <= horizon)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
}

const buildCalendarGrid = (
  focusDate: Date,
  eventsByDay: Map<string, WorldEventWithDate[]>,
): CalendarDay[] => {
  const start = new Date(focusDate.getFullYear(), focusDate.getMonth(), 1)
  const weekday = (start.getDay() + 6) % 7 // Monday-first
  const firstVisible = new Date(start)
  firstVisible.setDate(start.getDate() - weekday)

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(firstVisible)
    date.setDate(firstVisible.getDate() + index)
    const key = formatKey(date)
    const events = eventsByDay.get(key) ?? []

    return {
      date,
      isCurrentMonth: date.getMonth() === focusDate.getMonth(),
      isToday: formatKey(date) === formatKey(new Date()),
      key,
      events,
    }
  })
}

function App() {
  const today = useMemo(() => startOfDay(new Date()), [])
  const [focusDate, setFocusDate] = useState(
    new Date(today.getFullYear(), today.getMonth(), 1),
  )
  const [activeCategories, setActiveCategories] = useState<EventCategory[]>([
    'culture',
    'planet',
    'peace',
    'health',
    'rights',
  ])
  const [selectedEvent, setSelectedEvent] = useState<WorldEventWithDate | null>(
    null,
  )

  const toggleCategory = (category: EventCategory) => {
    setActiveCategories((prev) =>
      prev.includes(category)
        ? prev.filter((c) => c !== category)
        : [...prev, category],
    )
  }

  const filteredEvents = useMemo(
    () =>
      INTERNATIONAL_EVENTS.filter((event) =>
        activeCategories.includes(event.category),
      ),
    [activeCategories],
  )

  const eventsThisYear = useMemo(
    () => hydrateEvents(focusDate.getFullYear(), filteredEvents),
    [focusDate, filteredEvents],
  )

  const eventsByDay = useMemo(() => {
    const map = new Map<string, WorldEventWithDate[]>()
    eventsThisYear.forEach((event) => {
      const key = formatKey(event.date)
      const current = map.get(key) ?? []
      map.set(key, [...current, event])
    })
    return map
  }, [eventsThisYear])

  const calendarDays = useMemo(
    () => buildCalendarGrid(focusDate, eventsByDay),
    [focusDate, eventsByDay],
  )

  const monthHighlights = useMemo(
    () =>
      eventsThisYear
        .filter((event) => event.date.getMonth() === focusDate.getMonth())
        .sort((a, b) => a.date.getTime() - b.date.getTime()),
    [eventsThisYear, focusDate],
  )

  const upcomingWithin30 = useMemo(
    () => computeUpcoming30Days(today, filteredEvents),
    [today, filteredEvents],
  )

  const shiftMonth = (delta: number) => {
    setFocusDate((current) => {
      const next = new Date(current)
      next.setMonth(current.getMonth() + delta, 1)
      return next
    })
  }

  const monthLabel = new Intl.DateTimeFormat('ko', {
    month: 'long',
    year: 'numeric',
  }).format(focusDate)

  const todayLabel = new Intl.DateTimeFormat('ko', {
    month: 'long',
    day: 'numeric',
    weekday: 'short',
  }).format(today)

  const formatEventDate = (date: Date) =>
    date.toLocaleDateString('ko', { month: 'long', day: 'numeric', weekday: 'short' })

  return (
    <div className="app-shell">
      <div className="glow blur-a" aria-hidden="true"></div>
      <div className="glow blur-b" aria-hidden="true"></div>

      <header className="masthead">
        <p className="eyebrow">World day radar · {todayLabel}</p>
        <h1>유네스코/UN 세계 기념일, 귀엽고 세련되게</h1>
        <p className="lede">
          월간 그리드에 UNESCO/UN 국제 기념일을 모아두었어요. 오늘과 다음 30일
          흐름도 한 번에 스캔!
        </p>
        <div className="mascot-card" role="note">
          <div className="mascot">🌏✨</div>
          <div>
            <p className="mascot-lede">마스코트 "위키부기" 등장!</p>
            <p className="mascot-sub">칩을 클릭하면 유래/설명이 뿅 하고 떠요. 필터로 테마만 추출 가능.</p>
          </div>
        </div>
        <div className="stat-row">
          <div className="stat-card">
            <span className="stat-label">이번 달 하이라이트</span>
            <strong className="stat-value">{monthHighlights.length}개</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">다가오는 30일</span>
            <strong className="stat-value">{upcomingWithin30.length}개</strong>
          </div>
          <div className="stat-card">
            <span className="stat-label">포커스 월</span>
            <strong className="stat-value">{monthLabel}</strong>
          </div>
        </div>

        <div className="legend">
          {(
            [
              ['culture', '문화·창의'],
              ['planet', '지구·환경'],
              ['peace', '평화·연대'],
              ['health', '건강'],
              ['rights', '인권·포용'],
            ] as [EventCategory, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              className={`legend-chip ${EVENT_PALETTE[key]} ${activeCategories.includes(key) ? 'on' : 'off'}`}
              onClick={() => toggleCategory(key)}
              aria-pressed={activeCategories.includes(key)}
            >
              <span className="swatch" aria-hidden="true"></span>
              {label}
            </button>
          ))}
        </div>
      </header>

      <section className="panel">
        <div className="panel-header">
          <div>
            <p className="eyebrow">월간 뷰</p>
            <h2>{monthLabel}</h2>
          </div>
          <div className="controls">
            <button onClick={() => shiftMonth(-1)} aria-label="이전 달로 이동">
              ←
            </button>
            <button onClick={() => setFocusDate(today)} aria-label="이번 달 보기">
              오늘
            </button>
            <button onClick={() => shiftMonth(1)} aria-label="다음 달로 이동">
              →
            </button>
          </div>
        </div>

        <div className="calendar">
          <div className="weekday-row">
            {WEEKDAYS.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="day-grid">
            {calendarDays.map((day) => (
              <article
                key={day.key}
                className={`day ${day.isCurrentMonth ? 'in' : 'out'} ${day.isToday ? 'today' : ''}`}
              >
                <div className="day-number">{day.date.getDate()}</div>
                <div className="chips">
                  {day.events.map((event) => (
                    <button
                      key={event.id}
                      className={`chip ${event.tone}`}
                      onClick={() => setSelectedEvent(event)}
                    >
                      {event.title}
                    </button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="split">
        <div className="panel highlight-panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">이번 달 주요 일정</p>
              <h3>{monthHighlights.length > 0 ? '이 달에 주목할 날' : '등록된 일정이 없어요'}</h3>
            </div>
          </div>
          <div className="list">
            {monthHighlights.map((event) => (
              <button
                key={event.id}
                className="list-row"
                onClick={() => setSelectedEvent(event)}
              >
                <div className="badge-stack">
                  <span className={`chip tiny ${event.tone}`}>{event.region}</span>
                  <strong className="list-date">
                    {event.date.toLocaleDateString('ko', {
                      month: 'long',
                      day: 'numeric',
                    })}
                  </strong>
                </div>
                <div>
                  <p className="list-title">{event.title}</p>
                  <p className="list-sub">{event.summary}</p>
                </div>
              </button>
            ))}
            {monthHighlights.length === 0 && (
              <p className="muted">이 달에는 입력된 세계 기념일이 없습니다.</p>
            )}
          </div>
        </div>

        <div className="panel upcoming-panel">
          <div className="panel-header">
            <div>
              <p className="eyebrow">다가오는 30일</p>
              <h3>지금부터 한 달</h3>
            </div>
          </div>
          <div className="list">
            {upcomingWithin30.map((event) => (
              <button
                key={event.id}
                className="list-row compact"
                onClick={() => setSelectedEvent(event)}
              >
                <div className="badge-stack">
                  <span className={`chip tiny ${event.tone}`}>{event.region}</span>
                  <strong className="list-date">
                    {event.date.toLocaleDateString('ko', {
                      month: 'numeric',
                      day: 'numeric',
                      weekday: 'short',
                    })}
                  </strong>
                </div>
                <div>
                  <p className="list-title">{event.title}</p>
                  <p className="list-sub">{event.summary}</p>
                </div>
              </button>
            ))}
            {upcomingWithin30.length === 0 && (
              <p className="muted">30일 내 예정된 항목이 없습니다.</p>
            )}
          </div>
        </div>
      </section>

      {selectedEvent && (
        <div className="modal" role="dialog" aria-modal="true">
          <div className="modal-backdrop" onClick={() => setSelectedEvent(null)}></div>
          <div className="modal-card" role="document">
            <button className="close" onClick={() => setSelectedEvent(null)} aria-label="닫기">
              ×
            </button>
            <p className="eyebrow">유래 & 설명</p>
            <h3>{selectedEvent.title}</h3>
            <p className="modal-date">{formatEventDate(selectedEvent.date)} · {selectedEvent.region}</p>
            <div className={`chip tiny ${selectedEvent.tone}`}>{selectedEvent.category}</div>
            <p className="modal-summary">{selectedEvent.summary}</p>
            {selectedEvent.origin && <p className="modal-origin">{selectedEvent.origin}</p>}
          </div>
        </div>
      )}
    </div>
  )
}

export default App
