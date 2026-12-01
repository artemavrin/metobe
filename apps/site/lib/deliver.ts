/**
 * Hands a request to the sales channels; true when somebody will read it.
 *
 * The channels (mail, Telegram) come with the delivery step of docs/LANDING-PLAN.md. Until then a request goes to the
 * log, which is also the mode for local development. In production without a channel nobody would read the log, so
 * the person is told to write to the sales address instead of being promised an answer.
 */
export const deliverLead = (text: string): Promise<boolean> => {
  if (process.env.NODE_ENV === "production") {
    return Promise.resolve(false);
  }
  console.info(`[lead]\n${text}`);
  return Promise.resolve(true);
};
