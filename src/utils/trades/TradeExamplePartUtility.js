export const bar = text => ({ kind: 'bar', text })

export const photo = text => ({ kind: 'photo', text })

export const button = text => ({ kind: 'button', text })

export const prices = (title, rows) => ({ kind: 'prices', title, rows })

export const list = (title, rows, steps = false) => ({ kind: 'list', title, rows, steps })

export const form = (title, rows, send) => ({ kind: 'form', title, rows, send })

export const shots = (title, rows) => ({ kind: 'shots', title, rows })

export const map = (title, text) => ({ kind: 'map', title, text })
