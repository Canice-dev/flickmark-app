export function getNameParts(
  firstName: string | null | undefined,
  lastName: string | null | undefined,
) {
  return {
    firstName: firstName?.trim() ?? "",
    lastName: lastName?.trim() ?? "",
  };
}

export function getPublicFirstName(
  firstName: string | null | undefined,
  lastName: string | null | undefined,
) {
  return getNameParts(firstName, lastName).firstName || null;
}

export function getFullName(
  firstName: string | null | undefined,
  lastName: string | null | undefined,
) {
  const name = getNameParts(firstName, lastName);
  return [name.firstName, name.lastName].filter(Boolean).join(" ") || null;
}
