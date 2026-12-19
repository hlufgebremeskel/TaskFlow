import api from './api';

const taskService = {
  async getTasks({
    page = 1,
    limit = 100,
    status,
    priority,
    deadline,
    categoryId,
    search,
    sortBy,
    clientDate,
  } = {}) {
    const params = { page, limit };

    if (status && status !== 'ALL') {
      params.status = status;
    }

    if (priority && priority !== 'ALL') {
      params.priority = priority;
    }

    if (deadline && deadline !== 'ALL') {
      params.deadline = deadline;
      if (clientDate) {
        params.clientDate = clientDate;
      }
    }

    if (categoryId && categoryId !== 'ALL') {
      params.categoryId = categoryId;
    }

    if (search && search.trim()) {
      params.search = search.trim();
    }

    if (sortBy) {
      params.sortBy = sortBy;
    }

    const response = await api.get('/tasks', { params });
    return response.data;
  },

  async getTaskById(id) {
    const response = await api.get(`/tasks/${id}`);
    return response.data;
  },

  async createTask(payload) {
    const response = await api.post('/tasks', payload);
    return response.data;
  },

  async updateTask(id, payload) {
    const response = await api.patch(`/tasks/${id}`, payload);
    return response.data;
  },

  async completeTask(id) {
    const response = await api.patch(`/tasks/${id}/complete`);
    return response.data;
  },

  async reopenTask(id) {
    const response = await api.patch(`/tasks/${id}/reopen`);
    return response.data;
  },

  async deleteTask(id) {
    const response = await api.delete(`/tasks/${id}`);
    return response.data;
  },
};

export default taskService;
