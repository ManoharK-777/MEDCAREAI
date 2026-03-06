import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const srcPath = path.join(__dirname, 'raw_medicines.txt');
const destPath = path.join(__dirname, 'medicineDatabase.js');

const rawData = fs.readFileSync(srcPath, 'utf8');

// Filter out categories and empty lines
const medicineList = rawData.split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0 && !line.match(/^[\p{Emoji_Presentation}\p{Extended_Pictographic}]|^\d/u)) // ignores emoji lines
    .filter(line => !line.includes('51–100') && !line.includes('101–180') && !line.includes('181–240') && !line.includes('241–300') && !line.includes('301–350') && !line.includes('351–400') && !line.includes('401–450') && !line.includes('451–500'));

const uniqueMedicines = [...new Set(medicineList)];

const exportStr = `

export const additionalMedicineList = ${JSON.stringify(uniqueMedicines, null, 2)};
`;

fs.appendFileSync(destPath, exportStr);
console.log('Done appending to medicineDatabase.js');

