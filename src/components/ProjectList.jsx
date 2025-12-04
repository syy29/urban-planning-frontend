import React, { useState, useEffect } from 'react';
import { Card, Button, List, Modal, Form, Input, message } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { projects } from '../api';

function ProjectList({ currentUser }) {
    const navigate = useNavigate();
    const [projectList, setProjectList] = useState([]);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [form] = Form.useForm();
    const [editingProject, setEditingProject] = useState(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (currentUser) {
            fetchProjects();
        }
    }, [currentUser]);

    const fetchProjects = async () => {
        setLoading(true);
        try {
            const response = await projects.getAll(currentUser.id);
            setProjectList(response.data);
        } catch (error) {
            message.error('获取项目列表失败: ' + (error.response?.data || error.message));
        } finally {
            setLoading(false);
        }
    };

    const handleCreateProject = () => {
        setEditingProject(null);
        form.resetFields();
        setIsModalVisible(true);
    };

    const handleEditProject = (project) => {
        setEditingProject(project);
        form.setFieldsValue({ name: project.name, description: project.description });
        setIsModalVisible(true);
    };

    const handleDeleteProject = async (projectId) => {
        try {
            await projects.remove(projectId, currentUser.id);
            message.success('项目删除成功！');
            fetchProjects();
        } catch (error) {
            message.error('删除项目失败: ' + (error.response?.data || error.message));
        }
    };

    const handleModalOk = async () => {
        try {
            const values = await form.validateFields();
            if (editingProject) {
                // 更新项目
                await projects.update(editingProject.id, { ...editingProject, ...values }, currentUser.id);
                message.success('项目更新成功！');
            } else {
                // 创建新项目
                await projects.create({ ...values, canvasData: "{}" }, currentUser.id); // 新项目初始化空canvasData
                message.success('项目创建成功！');
            }
            setIsModalVisible(false);
            fetchProjects();
        } catch (error) {
            if (error.response) {
                message.error('操作失败: ' + error.response.data);
            } else if (error.message) {
                message.error('操作失败: ' + error.message);
            } else {
                message.error('表单验证失败。');
            }
        }
    };

    const handleModalCancel = () => {
        setIsModalVisible(false);
    };

    const handleOpenEditor = (projectId) => {
        navigate(`/editor/${projectId}`);
    };

    return (
        <div>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleCreateProject} style={{ marginBottom: 20 }}>
                创建新项目
            </Button>
            <List
                loading={loading}
                itemLayout="horizontal"
                dataSource={projectList}
                renderItem={item => (
                    <List.Item
                        actions={[
                            <Button type="link" onClick={() => handleOpenEditor(item.id)}>打开编辑器</Button>,
                            <Button type="link" icon={<EditOutlined />} onClick={() => handleEditProject(item)}>编辑</Button>,
                            <Button type="link" danger icon={<DeleteOutlined />} onClick={() => handleDeleteProject(item.id)}>删除</Button>,
                        ]}
                    >
                        <List.Item.Meta
                            title={item.name}
                            description={item.description || "暂无描述"}
                        />
                    </List.Item>
                )}
            />

            <Modal
                title={editingProject ? "编辑项目" : "创建新项目"}
                open={isModalVisible}
                onOk={handleModalOk}
                onCancel={handleModalCancel}
                confirmLoading={loading}
            >
                <Form form={form} layout="vertical" name="project_form">
                    <Form.Item
                        name="name"
                        label="项目名称"
                        rules={[{ required: true, message: '请输入项目名称!' }]}
                    >
                        <Input />
                    </Form.Item>
                    <Form.Item
                        name="description"
                        label="项目描述"
                    >
                        <Input.TextArea rows={4} />
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
}

export default ProjectList;