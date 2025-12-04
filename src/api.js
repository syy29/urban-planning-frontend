import axios from 'axios';

const API_BASE_URL = 'http://localhost:8080/api'; // 后端API地址

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
    withCredentials: true, // 允许发送cookie等凭证
});

export const auth = {
    register: (userData) => api.post('/auth/register', userData),
    login: (credentials) => api.post('/auth/login', credentials),
};

export const projects = {
    create: (projectData, userId) => api.post(`/projects?userId=${userId}`, projectData),
    getAll: (userId) => api.get(`/projects?userId=${userId}`),
    getById: (projectId, userId) => api.get(`/projects/${projectId}?userId=${userId}`),
    update: (projectId, projectData, userId) => api.put(`/projects/${projectId}?userId=${userId}`, projectData),
    remove: (projectId, userId) => api.delete(`/projects/${projectId}?userId=${userId}`),
};