import { useId } from "react";
import type { WeeklyScheduleEntry } from "../api/types";
import { ar } from "../content/ar";
import { SCHEDULE_TIME_OPTIONS } from "../utils/schedule";
import { Button } from "./Button";
import { FormField } from "./FormField";

interface WeeklyScheduleEditorProps {
  entries: WeeklyScheduleEntry[];
  errors: Record<string, string>;
  disabled?: boolean;
  onChange: (entries: WeeklyScheduleEntry[]) => void;
}

function TimeSelect({
  id,
  value,
  describedBy,
  invalid,
  onChange,
}: {
  id: string;
  value: string;
  describedBy?: string;
  invalid: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <select
      id={id}
      className={`form-select cf-form-control ${invalid ? "is-invalid" : ""}`.trim()}
      value={value}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      onChange={(event) => onChange(event.target.value)}
    >
      {SCHEDULE_TIME_OPTIONS.map((time) => (
        <option key={time} value={time}>
          {time}
        </option>
      ))}
    </select>
  );
}

export function WeeklyScheduleEditor({
  entries,
  errors,
  disabled = false,
  onChange,
}: WeeklyScheduleEditorProps) {
  const fieldId = useId();

  const updateEntry = (index: number, patch: Partial<WeeklyScheduleEntry>) => {
    onChange(
      entries.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, ...patch } : entry,
      ),
    );
  };

  const addEntry = () => {
    const usedDays = new Set(entries.map((entry) => entry.dayOfWeek));
    const nextDay =
      [0, 1, 2, 3, 4, 5, 6].find((day) => !usedDays.has(day)) ?? 0;
    onChange([
      ...entries,
      { dayOfWeek: nextDay, startTime: "09:00", endTime: "17:00" },
    ]);
  };

  const removeEntry = (index: number) => {
    onChange(entries.filter((_, entryIndex) => entryIndex !== index));
  };

  return (
    <fieldset className="mb-3">
      <legend className="form-label fw-semibold mb-1">
        {ar.admin.schedule.title}
      </legend>
      <p className="form-text mt-0 mb-2">{ar.admin.schedule.hint}</p>

      {errors.weeklySchedule && (
        <div className="invalid-feedback d-block fw-semibold mb-2">
          {errors.weeklySchedule}
        </div>
      )}

      {entries.length === 0 ? (
        <p className="text-secondary small mb-2">{ar.admin.schedule.empty}</p>
      ) : (
        <div className="d-flex flex-column gap-2 mb-2">
          {entries.map((entry, index) => (
            <div key={`${fieldId}-entry-${index}`} className="cf-muted-box p-3">
              <div className="row g-2 align-items-end">
                <div className="col-12 col-md-4">
                  <FormField
                    id={`${fieldId}-day-${index}`}
                    label={ar.admin.schedule.dayLabel}
                    error={errors[`weeklySchedule[${index}].dayOfWeek`]}
                  >
                    {({ id, describedBy, invalid }) => (
                      <select
                        id={id}
                        className={`form-select cf-form-control ${
                          invalid ? "is-invalid" : ""
                        }`.trim()}
                        value={entry.dayOfWeek}
                        aria-invalid={invalid}
                        aria-describedby={describedBy}
                        onChange={(event) =>
                          updateEntry(index, {
                            dayOfWeek: Number(event.target.value),
                          })
                        }
                      >
                        {ar.weekdays.map((dayName, dayIndex) => (
                          <option key={dayName} value={dayIndex}>
                            {dayName}
                          </option>
                        ))}
                      </select>
                    )}
                  </FormField>
                </div>

                <div className="col-6 col-md-3">
                  <FormField
                    id={`${fieldId}-start-${index}`}
                    label={ar.admin.schedule.startLabel}
                    error={errors[`weeklySchedule[${index}].startTime`]}
                  >
                    {({ id, describedBy, invalid }) => (
                      <TimeSelect
                        id={id}
                        value={entry.startTime}
                        describedBy={describedBy}
                        invalid={invalid}
                        onChange={(value) =>
                          updateEntry(index, { startTime: value })
                        }
                      />
                    )}
                  </FormField>
                </div>

                <div className="col-6 col-md-3">
                  <FormField
                    id={`${fieldId}-end-${index}`}
                    label={ar.admin.schedule.endLabel}
                    error={errors[`weeklySchedule[${index}].endTime`]}
                  >
                    {({ id, describedBy, invalid }) => (
                      <TimeSelect
                        id={id}
                        value={entry.endTime}
                        describedBy={describedBy}
                        invalid={invalid}
                        onChange={(value) =>
                          updateEntry(index, { endTime: value })
                        }
                      />
                    )}
                  </FormField>
                </div>

                <div className="col-12 col-md-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-100"
                    disabled={disabled}
                    onClick={() => removeEntry(index)}
                  >
                    {ar.admin.schedule.removeButton}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        disabled={disabled || entries.length >= 7}
        onClick={addEntry}
      >
        {ar.admin.schedule.addButton}
      </Button>
    </fieldset>
  );
}
