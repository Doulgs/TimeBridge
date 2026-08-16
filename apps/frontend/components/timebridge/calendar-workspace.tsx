"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { CalendarEvent } from "@/types/timebridge";
import {
  addDays,
  differenceInMinutes,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarClock, Clock3, Link2 } from "lucide-react";

export type CalendarMode = "day" | "three-days" | "week" | "month";

const START_HOUR = 6;
const END_HOUR = 23;
const HOUR_HEIGHT = 64;
const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, index) => START_HOUR + index);

function daysForMode(date: Date, mode: Exclude<CalendarMode, "month">) {
  if (mode === "day") return [date];
  if (mode === "three-days") return [date, addDays(date, 1), addDays(date, 2)];
  return eachDayOfInterval({
    start: startOfWeek(date, { weekStartsOn: 1 }),
    end: endOfWeek(date, { weekStartsOn: 1 }),
  });
}

function EventSummary({ event }: { event: CalendarEvent }) {
  const start = new Date(event.startsAt);
  const end = new Date(event.endsAt);
  return (
    <div className="calendar-event-summary">
      <div className="calendar-event-summary__title">
        <span className="calendar-event-summary__mark" />
        <strong>{event.title}</strong>
      </div>
      <span>
        <Clock3 size={13} />
        {format(start, "HH:mm")}–{format(end, "HH:mm")} · {differenceInMinutes(end, start)} min
      </span>
      <span>
        <CalendarClock size={13} />
        {event.status ?? "Agendado"}
      </span>
      {event.taskReference && (
        <span>
          <Link2 size={13} />
          {event.taskReference}
        </span>
      )}
      {event.categoryName && <span>Categoria · {event.categoryName}</span>}
      {!!event.tags?.length && <span>Tags · {event.tags.map((tag) => tag.name).join(", ")}</span>}
      {!!event.attendees?.length && (
        <span>
          Participantes ·{" "}
          {event.attendees
            .map((attendee) => attendee.displayName || attendee.email)
            .filter(Boolean)
            .join(", ")}
        </span>
      )}
      {event.description && <p>{event.description}</p>}
    </div>
  );
}

function EventChip({ event, compact = false }: { event: CalendarEvent; compact?: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className={`calendar-event-chip ${compact ? "compact" : ""}`}
          onClick={(click) => click.stopPropagation()}
        >
          {!compact && <time>{format(new Date(event.startsAt), "HH:mm")}</time>}
          <span>{event.title}</span>
        </button>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8} className="calendar-event-tooltip">
        <EventSummary event={event} />
      </TooltipContent>
    </Tooltip>
  );
}

function MonthView({
  date,
  events,
  onCreateAt,
}: {
  date: Date;
  events: CalendarEvent[];
  onCreateAt: (date: Date) => void;
}) {
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(date), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(date), { weekStartsOn: 1 }),
  });
  return (
    <div className="calendar-month">
      <div className="calendar-month__weekdays">
        {["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"].map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div className="calendar-month__grid">
        {days.map((day) => {
          const dayEvents = events.filter((event) => isSameDay(new Date(event.startsAt), day));
          return (
            <div
              role="button"
              tabIndex={0}
              key={day.toISOString()}
              className={`calendar-month__day ${!isSameMonth(day, date) ? "outside" : ""}`}
              onClick={() => onCreateAt(day)}
              onKeyDown={(keyEvent) => {
                if (keyEvent.key === "Enter" || keyEvent.key === " ") onCreateAt(day);
              }}
            >
              <span className={isToday(day) ? "today" : ""}>{format(day, "d")}</span>
              <div>
                {dayEvents.slice(0, 3).map((event) => (
                  <EventChip key={event.id} event={event} compact />
                ))}
              </div>
              {dayEvents.length > 3 && <small>+{dayEvents.length - 3} eventos</small>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TimeGrid({
  date,
  mode,
  events,
  onCreateAt,
}: {
  date: Date;
  mode: Exclude<CalendarMode, "month">;
  events: CalendarEvent[];
  onCreateAt: (date: Date) => void;
}) {
  const days = daysForMode(date, mode);
  return (
    <div className="calendar-time-view">
      <div
        className="calendar-time-view__header"
        style={{ gridTemplateColumns: `64px repeat(${days.length}, minmax(130px, 1fr))` }}
      >
        <span />
        {days.map((day) => (
          <div key={day.toISOString()} className={isToday(day) ? "today" : ""}>
            <small>{format(day, "EEE", { locale: ptBR })}</small>
            <strong>{format(day, "d")}</strong>
          </div>
        ))}
      </div>
      <div className="calendar-time-view__scroll">
        <div
          className="calendar-time-view__body"
          style={{
            gridTemplateColumns: `64px repeat(${days.length}, minmax(130px, 1fr))`,
            height: hours.length * HOUR_HEIGHT,
          }}
        >
          <div className="calendar-time-view__hours">
            {hours.map((hour) => (
              <span key={hour} style={{ height: HOUR_HEIGHT }}>
                {String(hour).padStart(2, "0")}:00
              </span>
            ))}
          </div>
          {days.map((day) => {
            const dayEvents = events.filter((event) => isSameDay(new Date(event.startsAt), day));
            return (
              <div key={day.toISOString()} className="calendar-time-view__day">
                {hours.map((hour) => (
                  <button
                    key={hour}
                    type="button"
                    className="calendar-time-view__slot"
                    style={{ height: HOUR_HEIGHT }}
                    aria-label={`Criar evento em ${format(day, "dd/MM")} às ${hour}:00`}
                    onClick={() => {
                      const selected = new Date(day);
                      selected.setHours(hour, 0, 0, 0);
                      onCreateAt(selected);
                    }}
                  />
                ))}
                {dayEvents.map((event) => {
                  const start = new Date(event.startsAt);
                  const end = new Date(event.endsAt);
                  const minutesFromStart =
                    (start.getHours() - START_HOUR) * 60 + start.getMinutes();
                  const top = Math.max(0, (minutesFromStart / 60) * HOUR_HEIGHT);
                  const height = Math.max(28, (differenceInMinutes(end, start) / 60) * HOUR_HEIGHT);
                  return (
                    <div
                      className="calendar-time-view__event"
                      key={event.id}
                      style={{ top, height }}
                    >
                      <EventChip event={event} />
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function CalendarWorkspace({
  date,
  mode,
  events,
  onCreateAt,
}: {
  date: Date;
  mode: CalendarMode;
  events: CalendarEvent[];
  onCreateAt: (date: Date) => void;
}) {
  return (
    <section className="calendar-workspace">
      {mode === "month" ? (
        <MonthView date={date} events={events} onCreateAt={onCreateAt} />
      ) : (
        <TimeGrid date={date} mode={mode} events={events} onCreateAt={onCreateAt} />
      )}
    </section>
  );
}
