const defaultKey = "Data";

export function saveData(data, key = defaultKey) {
  const serializedData = JSON.stringify(data);

  if (serializedData === undefined) {
    throw new TypeError("Data skal kunne gemmes som JSON.");
  }

  localStorage.setItem(key, serializedData);
}

export function loadData(key = defaultKey) {
  const data = localStorage.getItem(key);

  if (data === null) {
    return null;
  }

  try {
    return JSON.parse(data);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }

    throw error;
  }
}
