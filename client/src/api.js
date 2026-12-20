import axios from 'axios';

// En Pages se configura con la variable VITE_API_URL del repositorio
const SERVER_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');
const API_URL = `${SERVER_URL}/api`;

export const getVideoInfo = async (url) => {
    try {
        const response = await axios.post(`${API_URL}/info`, { url });
        return response.data;
    } catch (error) {
        throw error.response ? error.response.data : error;
    }
};

export const getDownloadUrl = (url, format) => {
    return `${API_URL}/download?url=${encodeURIComponent(url)}&format=${format}`;
};
