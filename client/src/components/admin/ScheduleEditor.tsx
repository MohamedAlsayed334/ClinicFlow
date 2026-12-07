import type { WeeklyScheduleEntry } from "../../api/types";
import { ar } from "../../content/ar";
import {
  DEFAULT_END_TIME,
  DEFAULT_START_TIME,
  TIME_OPTIONS,
  WEEKDAY_NUMBERS,
  formatScheduleTime,
} from "../../utils/schedule";
import { StatusPill } from "../ui";

export interface ScheduleEditorProps {
  value: WeeklyScheduleEntry[];
  onChange: (next: WeeklyScheduleEntry[]) => void;
  dayErrors?: Record<number, string>;
}

function sortSchedule(
  entries: ReadonlyArray<WeeklyScheduleEntry>,
): WeeklyScheduleEntry[] {
  return [...entries].sort((a, b) => a.dayOfWeek - b.dayOfWeek);
}

export function ScheduleEditor({
  value,
  onChange,
  dayErrors = {},
}: ScheduleEditorProps) {
  function findEntry(dayOfWeek: number): WeeklyScheduleEntry | undefined {
    return value.find((entry) => entry.dayOfWeek === dayOfWeek);
  }

  function toggleDay(dayOfWeek: number, enabled: boolean) {
    if (!enabled) {
      onChange(value.filter((entry) => entry.dayOfWeek !== dayOfWeek));
      return;
    }

    onChange(
      sortSchedule([
        ...value,
        {
          dayOfWeek,
          startTime: DEFAULT_START_TIME,
          endTime: DEFAULT_END_TIME,
        },
      ]),
    );
  }

  function updateEntry(
    dayOfWeek: number,
    field: "startTime" | "endTime",
    time: string,
  ) {
    onChange(
      value.map((entry) =>
        entry.dayOfWeek === dayOfWeek ? { ...entry, [field]: time } : entry,
      ),
    );
  }

  return (
    <div className="cf-schedule">
      {WEEKDAY_NUMBERS.map((dayOfWeek) => {
        const entry = findEntry(dayOfWeek);
        const dayLabel = ar.weekdays[dayOfWeek];
        const error = dayErrors[dayOfWeek];

        return (
          <div
            key={dayOfWeek}
            className={`cf-schedule-row ${entry ? "cf-schedule-row--open" : ""}`}
          >
            <div className="cf-schedule-day">
              <label
                htmlFor={`schedule-day-${dayOfWeek}`}
                className="cf-switch-label"
              >
                <input
                  id={`schedule-day-${dayOfWeek}`}
                  type="checkbox"
                  role="switch"
                  className="cf-switch-input"
                  checked={Boolean(entry)}
                  onChange={(event) =>
                    toggleDay(dayOfWeek, event.target.checked)
                  }
                />
                <span className="fw-semibold">{dayLabel}</span>
              </label>

              {entry ? (
                <StatusPill
                  label={ar.admin.doctorForm.openLabel}
                  tone="success"
                  className="d-md-none"
                />
              ) : null}
            </div>

            {entry ? (
              <div className="cf-schedule-times">
                <div className="cf-schedule-time-field">
                  <span className="cf-schedule-time-caption" aria-hidden="true">
                    {ar.admin.doctorForm.startTimeLabel}
                  </span>
                  <label
                    htmlFor={`schedule-day-${dayOfWeek}-start`}
                    className="visually-hidden"
                  >
                    {`${dayLabel} ${ar.admin.doctorForm.startTimeLabel}`}
                  </label>
                  <select
                    id={`schedule-day-${dayOfWeek}-start`}
                    className={`form-select ${error ? "is-invalid" : ""}`}
                    value={entry.startTime}
                    aria-invalid={Boolean(error)}
                    onChange={(event) =>
                      updateEntry(dayOfWeek, "startTime", event.target.value)
                    }
                  >
                    {TIME_OPTIONS.map((time) => (
                      <option key={time} value={time}>
                        {formatScheduleTime(time)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cf-schedule-time-field">
                  <span className="cf-schedule-time-caption" aria-hidden="true">
                    {ar.admin.doctorForm.endTimeLabel}
                  </span>
                  <label
                    htmlFor={`schedule-day-${dayOfWeek}-end`}
                    className="visually-hidden"
                  >
                    {`${dayLabel} ${ar.admin.doctorForm.endTimeLabel}`}
                  </label>
                  <select
                    id={`schedule-day-${dayOfWeek}-end`}
                    className={`form-select ${error ? "is-invalid" : ""}`}
                    value={entry.endTime}
                    aria-invalid={Boolean(error)}
                    onChange={(event) =>
                      updateEntry(dayOfWeek, "endTime", event.target.value)
                    }
                  >
                    {TIME_OPTIONS.map((time) => (
                      <option key={time} value={time}>
                        {formatScheduleTime(time)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="cf-schedule-closed">
                <StatusPill
                  label={ar.admin.doctorForm.closedLabel}
                  tone="neutral"
                />
              </div>
            )}

            {error ? (
              <p className="cf-form-error cf-schedule-error mb-0" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
