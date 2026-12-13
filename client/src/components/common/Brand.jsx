// Match the wordmark to the slant of the ES symbol.
const letterE =
  "M22 0H16C6.8 0 0 6.1 0 15s6.8 15 16 15h6v-7h-6c-4 0-6.7-1.6-8-4.7h13v-6.6H8C9.3 8.6 12 7 16 7h6Z";

function Wordmark({ compact }) {
  return (
    <svg
      viewBox="0 0 302 30"
      fill="currentColor"
      aria-hidden="true"
      className={`w-36 shrink-0 sm:w-40 ${compact ? "max-[400px]:hidden" : ""}`}
    >
      <g transform="translate(5 0) skewX(-9)">
        <path d={letterE} />
        <path transform="translate(23)" d="M0 0H8L15 21 22 0H30L19 30H11Z" />
        <path transform="translate(52)" d={letterE} />
        <path
          transform="translate(78)"
          d="M0 30V0H7L20 17.5V0H27V30H20L7 12.5V30Z"
        />
        <path transform="translate(108)" d="M0 0H25V7H16V30H9V7H0Z" />
        <path
          transform="translate(135)"
          d="M23 0H10a9.2 9.2 0 0 0 0 18.4h5a2.3 2.3 0 0 1 0 4.6H1v7h14a9.2 9.2 0 0 0 0-18.4h-5a2.3 2.3 0 0 1 0-4.6h13Z"
        />
        <path
          transform="translate(163)"
          fillRule="evenodd"
          d="M0 30V0H14a10.5 10.5 0 0 1 0 21H7V30ZM7 7V14H14a3.5 3.5 0 0 0 0-7Z"
        />
        <path
          transform="translate(191)"
          d="M0 0H7V11.5H19V0H26V30H19V18.5H7V30H0Z"
        />
        <path transform="translate(221)" d={letterE} />
        <path
          transform="translate(247)"
          fillRule="evenodd"
          d="M0 30V0H14a10.5 10.5 0 0 1 5 19.75L26 30H17.5L11.5 21H7V30ZM7 7V14H14a3.5 3.5 0 0 0 0-7Z"
        />
        <path transform="translate(274)" d={letterE} />
      </g>
    </svg>
  );
}

export default function Brand({ compact = false }) {
  return (
    <span className="inline-flex items-center gap-2 align-middle">
      <img
        src="/eventsphere.svg?v=2"
        alt=""
        width="36"
        height="36"
        className="size-9 shrink-0 [color-scheme:inherit] sm:size-10"
      />
      <Wordmark compact={compact} />
      <span className="sr-only">EventSphere</span>
    </span>
  );
}
