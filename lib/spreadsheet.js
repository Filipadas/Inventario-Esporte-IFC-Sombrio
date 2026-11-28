var ExcelJS = require('exceljs');

var columns = [
  { key: 'quantity', label: 'Quantidade' },
  { key: 'item', label: 'Item' },
  { key: 'brand', label: 'Marca' },
  { key: 'model', label: 'Modelo' },
  { key: 'category', label: 'Categoria' },
  { key: 'notes', label: 'Observações' },
  { key: 'location', label: 'Armário / prateleira' }
];

var titleFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B2E4F' } };
var headerFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D5A9E' } };
var headerBorderColor = { argb: 'FFFFFFFF' };
var cellBorderColor = { argb: 'FFD7E1DC' };
var damagedFill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE3E3' } };
var damagedBorderColor = { argb: 'FFE6B3B3' };

function displayValue(value) {
  return value && String(value).trim() ? String(value) : '—';
}

function cellValue(value) {
  var text = displayValue(value);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function fileSlug(category) {
  return String(category || 'geral')
    .toLocaleLowerCase('pt-BR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'geral';
}

function sheetName(category) {
  var name = String(category || 'Geral').replace(/[\\/?*[\]:]/g, '').trim();
  return name.slice(0, 31) || 'Geral';
}

function thinBorder(color) {
  return {
    top: { style: 'thin', color: color },
    left: { style: 'thin', color: color },
    bottom: { style: 'thin', color: color },
    right: { style: 'thin', color: color }
  };
}

async function createWorkbook(category, items) {
  var exportColumns = category === 'Geral'
    ? columns
    : columns.filter(function(column) { return column.key !== 'category'; });
  var workbook = new ExcelJS.Workbook();
  workbook.creator = 'IFC Sombrio';
  workbook.created = new Date();

  var worksheet = workbook.addWorksheet(sheetName(category), {
    views: [{ state: 'frozen', ySplit: 2 }]
  });

  worksheet.mergeCells(1, 1, 1, exportColumns.length);
  for (var c = 1; c <= exportColumns.length; c += 1) {
    var titleCell = worksheet.getCell(1, c);
    titleCell.fill = titleFill;
    titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  }
  worksheet.getCell(1, 1).value = 'Inventário esportivo — ' + category;
  worksheet.getRow(1).height = 34;

  var headerRow = worksheet.getRow(2);
  exportColumns.forEach(function(column, index) {
    var cell = headerRow.getCell(index + 1);
    cell.value = column.label;
    cell.fill = headerFill;
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = thinBorder(headerBorderColor);
  });
  headerRow.height = 28;

  var sortedItems = items.slice().sort(function(left, right) {
    return Number(left.category === 'Danificados') - Number(right.category === 'Danificados');
  });
  sortedItems.forEach(function(item, rowIndex) {
    var damaged = item.category === 'Danificados';
    var row = worksheet.getRow(rowIndex + 3);
    exportColumns.forEach(function(column, index) {
      var cell = row.getCell(index + 1);
      if (damaged) {
        cell.fill = damagedFill;
        cell.border = thinBorder(damagedBorderColor);
      }
      cell.value = cellValue(item[column.key]);
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.font = {
        name: 'Calibri',
        size: 10,
        color: { argb: damaged ? 'FF742D2D' : 'FF1D2821' }
      };
      if (!damaged) {
        cell.border = thinBorder(cellBorderColor);
      }
    });
    row.height = 24;
  });

  exportColumns.forEach(function(column, index) {
    var longest = sortedItems.reduce(function(max, item) {
      return Math.max(max, displayValue(item[column.key]).length);
    }, column.label.length);
    worksheet.getColumn(index + 1).width = Math.min(Math.max(longest + 4, 12), 60);
  });

  if (sortedItems.length) {
    worksheet.autoFilter = {
      from: { row: 2, column: 1 },
      to: { row: sortedItems.length + 2, column: exportColumns.length }
    };
  }

  return workbook;
}

async function createSpreadsheetBuffer(category, items) {
  var workbook = await createWorkbook(category, items);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

module.exports = {
  columns: columns,
  fileSlug: fileSlug,
  createSpreadsheetBuffer: createSpreadsheetBuffer
};
