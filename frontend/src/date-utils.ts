export function todayLocalDate(value = new Date()) {
  const pad = (part: number) => String(part).padStart(2, '0')
  return [value.getFullYear(), pad(value.getMonth() + 1), pad(value.getDate())].join('-')
}

export function todayUtcDate(value = new Date()) {
  return value.toISOString().slice(0, 10)
}

export function todayLocalDateTime(value = new Date()) {
  const pad = (part: number) => String(part).padStart(2, '0')
  return todayLocalDate(value) + 'T' + pad(value.getHours()) + ':' + pad(value.getMinutes())
}
