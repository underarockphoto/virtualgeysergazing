import { useEffect, useRef, useState } from 'react';
import styles from './DateTime24.module.css';

const LIMITS = { h: 23, m: 59, s: 59 };
const pad = (n) => String(n).padStart(2, '0');

/** "2026-11-07T13:44:30" → { date: '2026-11-07', h: '13', m: '44', s: '30' } (missing parts → '') */
function split(value) {
  const [date = '', time = ''] = (value ?? '').split('T');
  const [h = '', m = '', s = ''] = time.split(':');
  return { date, h, m, s };
}

/**
 * Date + 24-hour time picker. Drop-in for <input type="datetime-local">, but always 24 h:
 * `value` uses the same text format ("yyyy-MM-ddTHH:mm" or with ":ss" when `seconds`),
 * and `onChange(text)` gets that text ('' while incomplete) instead of an event.
 *
 * Typing: two digits jump to the next field; ↑/↓ step a field; Backspace in an empty field goes back;
 * pasting "13:44" or "13:44:30" into any time field fills them all.
 */
export default function DateTime24({ value, onChange, seconds = false, label = 'Date and time' }) {
  const fields = seconds ? ['h', 'm', 's'] : ['h', 'm'];
  // what's on screen; it can be half-typed while `value` is '' (incomplete)
  const [text, setText] = useState(() => split(value));
  const refs = { h: useRef(null), m: useRef(null), s: useRef(null) };

  // follow complete values set from outside (e.g. an eruption search filling the range);
  // '' is what we send while typing, so it never clears what's on screen
  useEffect(() => { if (value) setText(split(value)); }, [value]);

  /** Send the combined text up, or '' while anything is missing. */
  function emit(t) {
    const ok = t.date && fields.every((f) => /^\d{2}$/.test(t[f]));
    onChange(ok ? `${t.date}T${fields.map((f) => t[f]).join(':')}` : '');
  }

  /** Tidy one field (pad, clamp) and send the result up. */
  function commit(f, raw, t = text) {
    const n = raw === '' ? '' : pad(Math.min(LIMITS[f], Number(raw)));
    const next = { ...t, [f]: n };
    setText(next);
    emit(next);
  }

  function onType(f, raw) {
    const digits = raw.replace(/\D/g, '').slice(0, 2);
    setText((t) => ({ ...t, [f]: digits }));
    if (digits.length === 2) { // complete: tidy it and move on
      commit(f, digits, { ...text, [f]: digits });
      const i = fields.indexOf(f);
      if (i < fields.length - 1) refs[fields[i + 1]].current?.select();
    }
  }

  function onKeyDown(f, e) {
    const i = fields.indexOf(f);
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const cur = text[f] === '' ? 0 : Number(text[f]);
      const step = e.key === 'ArrowUp' ? 1 : -1;
      commit(f, String((cur + step + LIMITS[f] + 1) % (LIMITS[f] + 1)));
    } else if (e.key === 'Backspace' && text[f] === '' && i > 0) {
      e.preventDefault();
      refs[fields[i - 1]].current?.focus();
    } else if ((e.key === ':' || e.key === 'ArrowRight') && i < fields.length - 1 && (e.key === ':' || e.target.selectionStart === text[f].length)) {
      e.preventDefault();
      refs[fields[i + 1]].current?.select();
    } else if (e.key === 'ArrowLeft' && i > 0 && e.target.selectionStart === 0) {
      e.preventDefault();
      refs[fields[i - 1]].current?.select();
    }
  }

  function onPaste(e) {
    const m = e.clipboardData.getData('text').trim().match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);
    if (!m) return;
    e.preventDefault();
    const next = { ...text, h: pad(Math.min(23, +m[1])), m: pad(Math.min(59, +m[2])), s: pad(Math.min(59, +(m[3] ?? 0))) };
    setText(next);
    emit(next);
  }

  return (
    <span className={styles.picker} role="group" aria-label={label}>
      <input type="date" className={styles.date} value={text.date} aria-label={`${label} date`}
             onChange={(e) => { const next = { ...text, date: e.target.value }; setText(next); emit(next); }} />
      <span className={styles.time}>
        {fields.map((f, i) => (
          <span key={f} className={styles.part}>
            {i > 0 && <span className={styles.colon}>:</span>}
            <input
              ref={refs[f]} className={styles.field} inputMode="numeric" maxLength={2}
              placeholder={{ h: 'HH', m: 'MM', s: 'SS' }[f]}
              aria-label={`${label} ${{ h: 'hour', m: 'minute', s: 'second' }[f]}`}
              value={text[f]}
              onChange={(e) => onType(f, e.target.value)}
              onBlur={(e) => commit(f, e.target.value)}
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => onKeyDown(f, e)}
              onPaste={onPaste}
            />
          </span>
        ))}
      </span>
    </span>
  );
}