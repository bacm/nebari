/**
 * Photos chosen for a new tree, on their way to its page, which sends them. Files cannot go
 * through an address or a form without being sent: they wait in the memory of the browser.
 */
const arriving = new Map<string, File[]>();

export const handOver = (treeId: string, files: File[]) => void arriving.set(treeId, files);
export function takeArriving(treeId: string) {
  const files = arriving.get(treeId) ?? [];
  arriving.delete(treeId);
  return files;
}
