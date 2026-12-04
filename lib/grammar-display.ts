/** Hide printed sense markers while keeping source identities and argument numbers. */
export function grammarDisplayText(text: string): string {
  return text.replace(
    /(由于|才|就|并|还|由|等|与|而|较|可|同|卷)[1-9](?!\d)/g,
    "$1",
  );
}
