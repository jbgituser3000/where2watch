// The Criterion Collection logo (public-domain SVG from Wikimedia Commons; trademark of
// The Criterion Collection, used only to mark titles that have a Criterion release).
export default function CriterionLogo({ className = '', title }) {
  return (
    <svg className={`crit-logo ${className}`} viewBox="0 0 63 63" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      {title && <title>{title}</title>}
      <path fill="currentColor" d="M31.5,48C22.387,48,15,40.613,15,31.5C15,22.387,22.387,15,31.5,15c7.417,0,13.688,4.894,15.767,11.627l14.392-4.233C57.751,9.438,45.729,0,31.5,0C14.103,0,0,14.103,0,31.5C0,48.896,14.103,63,31.5,63c2.175,0,4.299-0.221,6.35-0.641l-3.443-14.631C33.462,47.896,32.493,48,31.5,48z" />
    </svg>
  )
}
