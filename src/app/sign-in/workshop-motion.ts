// These browser hints are optional and deliberately coarse. A missing hint
// leaves the decision to the screen and motion media queries.
export function supportsWorkshopMotion(cores: number, memoryGB?: number) {
  return !(cores > 0 && cores <= 4) && !(memoryGB && memoryGB <= 4);
}
