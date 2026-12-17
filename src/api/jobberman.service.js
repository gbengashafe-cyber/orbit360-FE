import { apiClient } from './apiClient';

const JOBBERMAN_API_KEY = import.meta.env.VITE_JOBBERMAN_API_KEY;
const JOBBERMAN_BASE_URL = 'https://api.jobberman.com/v2';

export const jobbermanService = {
  isConfigured: () => !!JOBBERMAN_API_KEY,

  // Ready to use once VITE_JOBBERMAN_API_KEY is set in .env
  async postJob(job) {
    if (!JOBBERMAN_API_KEY) {throw new Error('Jobberman API key not configured.');}
    return apiClient.post(
      `${JOBBERMAN_BASE_URL}/jobs`,
      {
        title: job.title,
        description: job.description,
        requirements: job.requirements,
        location: job.location,
        employment_type: job.employment_type,
        department: job.department,
      },
      { headers: { Authorization: `Bearer ${JOBBERMAN_API_KEY}` } }
    );
  },
};
