function ArrowIcon({ direction = 'right', small = false }) {
  return (
    <span className={`laporcak-button-icon${small ? ' is-small' : ''}${direction === 'left' ? ' is-left' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        <path d="M4 12h15m-7-7 7 7-7 7" />
      </svg>
    </span>
  )
}

export default ArrowIcon
