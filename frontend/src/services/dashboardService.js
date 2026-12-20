import api from './api';
import { getTodayDateKey } from '../utils/dateUtils';

const dashboardService = {
  async getStats() {
    const response = await api.get('/dashboard/stats', {
      params: { clientDate: getTodayDateKey() },
    });
    return response.data;
  },
};

export default dashboardService;
