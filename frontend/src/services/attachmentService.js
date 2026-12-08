import api from './api';

export const getLeadAttachments = async (leadId) => {
  const response = await api.get(`/leads/${leadId}/attachments`);
  return response.data;
};

export const uploadLeadAttachments = async (leadId, files, onUploadProgress) => {
  const formData = new FormData();
  files.forEach((file) => {
    formData.append('files', file);
  });

  const response = await api.post(`/leads/${leadId}/attachments`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    onUploadProgress,
  });
  return response.data;
};

export const getProjectAttachments = async (projectId) => {
  const response = await api.get(`/projects/${projectId}/attachments`);
  return response.data;
};

export const uploadProjectAttachments = async (projectId, files, onUploadProgress) => {
  const formData = new FormData();
  files.forEach((file) => {
    formData.append('files', file);
  });

  const response = await api.post(`/projects/${projectId}/attachments`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    onUploadProgress,
  });
  return response.data;
};

export const fetchAttachmentPreviewBlob = async (attachmentId) => {
  const response = await api.get(`/attachments/${attachmentId}/preview`, {
    responseType: 'blob',
  });
  return response.data;
};

export const downloadAttachmentFile = async (attachmentId) => {
  const response = await api.get(`/attachments/${attachmentId}/download`, {
    responseType: 'blob',
  });
  return response.data;
};

export const deleteAttachment = async (attachmentId) => {
  const response = await api.delete(`/attachments/${attachmentId}`);
  return response.data;
};
