import ExcelJS from 'exceljs';

const generateExcel = async (scans, filePath) => {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Daily Scans');

  // Add header row
  worksheet.columns = [
    { header: 'Serial Number', key: 'serialNumber', width: 15 },
    { header: 'Scan ID', key: 'scanId', width: 25 },
    { header: 'Missed Items', key: 'missedItems', width: 30 },
    { header: 'Status', key: 'status', width: 15 },
    { header: 'Percentage', key: 'percentage', width: 15 },
    { header: 'Timestamp', key: 'timestamp', width: 30 },
  ];

  // Add data rows
  scans.forEach((scan, index) => {
    worksheet.addRow({
      serialNumber: index + 1,
      scanId: scan._id,
      missedItems: scan.scanDetails.missedItems ? scan.scanDetails.missedItems.join(', ') : 'None',
      status: scan.scanDetails.status || 'Unknown',
      percentage: scan.scanDetails.percentage || 'N/A',
      timestamp: new Date(scan.timestamp).toLocaleString(),
    });
  });

  // Ensure file path ends with .xlsx
  if (!filePath.endsWith('.xlsx')) {
    filePath += '.xlsx';
  }

  // Save to file
  await workbook.xlsx.writeFile(filePath);
};

export default generateExcel;