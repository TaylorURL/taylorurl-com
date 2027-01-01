/** Schema.org wants a bare decimal, with no currency sign or thousands comma. */
export const asDecimal = price => price.replace(/[^0-9.]/g, '')
