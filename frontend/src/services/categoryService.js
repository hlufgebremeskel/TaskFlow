import api from './api';

const categoryService = {
  async getCategories() {
    const response = await api.get('/categories');
    return response.data;
  },

  async getCategoryById(id) {
    const response = await api.get(`/categories/${id}`);
    return response.data;
  },

  async createCategory(payload) {
    const response = await api.post('/categories', payload);
    return response.data;
  },

  async updateCategory(id, payload) {
    const response = await api.patch(`/categories/${id}`, payload);
    return response.data;
  },

  async deleteCategory(id) {
    const response = await api.delete(`/categories/${id}`);
    return response.data;
  },
};

export default categoryService;
