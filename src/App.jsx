import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Layout, message } from 'antd';
import Login from './components/Login';
import Register from './components/Register';
import ProjectList from './components/ProjectList';
import CanvasEditor from './components/CanvasEditor';
import './App.css'; 

const { Header, Content, Footer } = Layout;

function App() {

    const [currentUser, setCurrentUser] = useState(() => {
        const storedUser = localStorage.getItem('currentUser');
        return storedUser ? JSON.parse(storedUser) : null;
    });

    useEffect(() => {
        if (currentUser) {
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
        } else {
            localStorage.removeItem('currentUser');
        }
    }, [currentUser]);

    const handleLogin = (user) => {
        setCurrentUser(user);
        message.success('登录成功！');
    };

    const handleLogout = () => {
        setCurrentUser(null);
        message.info('已退出登录。');
    };

    return (
        <Router>
            <Layout style={{ minHeight: '100vh' }}>
                <Header style={{ color: 'white', fontSize: '24px', textAlign: 'center' }}>
                    Web3D 交互式城市规划平台
                    {currentUser && (
                        <div style={{ float: 'right', fontSize: '16px' }}>
                            欢迎, {currentUser.username}！
                            <a onClick={handleLogout} style={{ marginLeft: '20px', color: 'white' }}>退出</a>
                        </div>
                    )}
                </Header>
                <Content style={{ padding: '0 50px', flex: 1 }}>
                    <div style={{ background: '#fff', padding: 24, minHeight: 280, marginTop: 20 }}>
                        <Routes>
                            <Route path="/login" element={currentUser ? <Navigate to="/projects" /> : <Login onLogin={handleLogin} />} />
                            <Route path="/register" element={currentUser ? <Navigate to="/projects" /> : <Register />} />
                            <Route
                                path="/projects"
                                element={currentUser ? <ProjectList currentUser={currentUser} /> : <Navigate to="/login" />}
                            />
                            <Route
                                path="/editor/:projectId"
                                element={currentUser ? <CanvasEditor currentUser={currentUser} /> : <Navigate to="/login" />}
                            />
                            <Route path="/" element={<Navigate to="/login" />} />
                        </Routes>
                    </div>
                </Content>
                <Footer style={{ textAlign: 'center' }}>
                    Web3D 交互式城市规划平台 ©2025 Created by 孙玉颖
                </Footer>
            </Layout>
        </Router>
    );
}

export default App;