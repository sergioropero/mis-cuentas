/** Stores plain records in the spreadsheet. Records read from it carry their `rowNumber`. */
class SheetRepository {
  constructor(spreadsheet) {
    this.spreadsheet = spreadsheet;
  }

  ensureSheet(table) {
    const { name } = SHEETS[table];
    const existing = this.spreadsheet.getSheetByName(name);
    if (existing) return existing;
    const sheet = this.spreadsheet.insertSheet(name);
    sheet.setFrozenRows(1);
    this.writeHeaders(table, sheet);
    return sheet;
  }

  writeHeaders(table, sheet = this.ensureSheet(table)) {
    const headers = SHEETS[table].columns.map((column) => column.header);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  }

  all(table) {
    const { columns } = SHEETS[table];
    const sheet = this.ensureSheet(table);
    const count = sheet.getLastRow() - 1;
    if (count < 1) return [];
    const rows = sheet.getRange(2, 1, count, columns.length).getValues();
    return rows.map((cells, index) => ({ ...SheetRepository.toRecord(columns, cells), rowNumber: index + 2 }));
  }

  find(table, predicate) {
    return this.all(table).find(predicate);
  }

  findById(table, id) {
    return this.find(table, (record) => record.id === id);
  }

  append(table, records) {
    this.writeRows(table, this.ensureSheet(table).getLastRow() + 1, records);
  }

  update(table, record) {
    this.writeRows(table, record.rowNumber, [record]);
  }

  /** Overwrites `existing` when there is one; otherwise adds the record. */
  upsert(table, existing, record) {
    if (existing) this.update(table, { ...record, rowNumber: existing.rowNumber });
    else this.append(table, [record]);
  }

  remove(table, record) {
    this.ensureSheet(table).deleteRow(record.rowNumber);
  }

  replaceAll(table, records) {
    const sheet = this.ensureSheet(table);
    const count = sheet.getLastRow() - 1;
    if (count > 0) sheet.getRange(2, 1, count, SHEETS[table].columns.length).clearContent();
    this.writeRows(table, 2, records);
  }

  writeRows(table, firstRow, records) {
    if (!records.length) return;
    const { columns } = SHEETS[table];
    const range = this.ensureSheet(table).getRange(firstRow, 1, records.length, columns.length);
    range.setNumberFormats(records.map(() => columns.map((column) => (column.type === 'number' ? '#,##0.00' : '@'))));
    range.setValues(records.map((record) => columns.map((column) => CELL_CODECS[column.type].encode(record[column.field], column))));
  }

  static toRecord(columns, cells) {
    return Object.fromEntries(columns.map((column, index) => [column.field, CELL_CODECS[column.type].decode(cells[index], column)]));
  }
}
