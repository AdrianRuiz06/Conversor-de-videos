import axios from 'axios';

const API_URL = 'http://localhost:3000/api';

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
