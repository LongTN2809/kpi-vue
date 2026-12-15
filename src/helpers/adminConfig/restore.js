export function sortRestoreData(restoreData, tableConfigs) {
  const result = [];
  const added = new Set();

  const addTable = (tableName) => {
    if (added.has(tableName)) {
      return;
    }

    const config = tableConfigs.find((item) => item.table === tableName);

    if (!config) {
      throw new Error(`Không tìm thấy config: ${tableName}`);
    }

    for (const dependency of config.dependsOn || []) {
      addTable(dependency);
    }

    added.add(tableName);

    const tableData = restoreData.find((item) => item.table === tableName);

    if (tableData) {
      result.push(tableData);
    }
  };

  for (const item of restoreData) {
    addTable(item.table);
  }

  return result;
}
