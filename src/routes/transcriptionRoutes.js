import { Router } from 'express';
import multer from 'multer';
import { transcriptionController } from '../controllers/transcriptionController.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

router.get('/', transcriptionController.listJobs);
router.get('/:id', transcriptionController.getJobById);
router.post('/', upload.single('audio'), transcriptionController.createJob);

export default router;
