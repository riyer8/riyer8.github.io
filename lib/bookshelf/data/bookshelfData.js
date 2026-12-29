import essayData from './essayData.js';
import bookData from './bookData.js';
import archiveData from './archivesData.js';
import researchPaperData from './researchPaperData.js';
import careerData from './careerData.js';

const bookshelfData = [...essayData, ...bookData, ...archiveData, ...careerData, ...researchPaperData];

export default bookshelfData;
