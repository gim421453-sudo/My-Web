export async function runAppNextManagementOperation<T>(input: {
  isCurrent(): boolean;
  action(): Promise<T>;
  confirmList(): Promise<boolean>;
}): Promise<{ current: false } | { current: true; result: T; listConfirmed: boolean }> {
  if (!input.isCurrent()) return { current: false };
  const result = await input.action();
  if (!input.isCurrent()) return { current: false };
  const listConfirmed = await input.confirmList();
  if (!input.isCurrent()) return { current: false };
  return { current: true, result, listConfirmed };
}
