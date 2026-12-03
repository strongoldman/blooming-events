// Choices for "Best time to call" on the Plan your event form (the team takes calls during the day).
// Empty means any time in the day. Shared by the form and the server check.
export const CALL_TIMES = ['Morning', 'Afternoon'] as const;

// Event types offered on the form; the server accepts only these.
export const EVENT_TYPES = ['Wedding', 'Birthday', 'Tribute or memorial', 'Other event'] as const;
