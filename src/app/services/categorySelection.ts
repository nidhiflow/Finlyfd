// Clicking the current category again must not clear an already selected subcategory.
export function categorySelection(currentCat: string | null, currentSub: string | null, nextCat: string) {
  return { categoryId: nextCat, subId: currentCat === nextCat ? currentSub : null };
}
