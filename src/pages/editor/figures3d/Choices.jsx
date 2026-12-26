// A row of buttons, of which one can be on
export default function Choices({ label, options, value, onPick, children }) {
  return (
    <div className="f3-choices" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="ed-choice">
        {options.map(option => (
          <button key={option} type="button" className={option === value ? "is-on" : ""} aria-pressed={value === undefined ? undefined : option === value} onClick={() => onPick(option)}>
            {option}
          </button>
        ))}
        {children}
      </div>
    </div>
  );
}
