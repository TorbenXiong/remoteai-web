export const loungeHourOptions = { hourCycle: 'h23' } as const;
export const loungeTimeOptions = { ...loungeHourOptions, hour: '2-digit', minute: '2-digit' } as const;
