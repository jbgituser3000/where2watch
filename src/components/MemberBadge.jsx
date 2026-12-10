// "#1", "#2"… next to a username: the order people joined where2watch.
// The first three get gold, silver and bronze.
const TIERS = { 1: 'gold', 2: 'silver', 3: 'bronze' }

export default function MemberBadge({ no, size }) {
  if (!Number.isInteger(no) || no < 1) return null
  return (
    <span className={`member-badge${TIERS[no] ? ` ${TIERS[no]}` : ''}${size === 'lg' ? ' lg' : ''}`} title={`Member #${no}: the ${ordinal(no)} person to join where2watch`}>
      #{no}
    </span>
  )
}

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}
