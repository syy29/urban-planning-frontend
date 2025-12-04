import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as fabric from 'fabric';
import { useParams, useNavigate } from 'react-router-dom';
import { Button, message, Space, Card, InputNumber, Divider, Select, Tooltip } from 'antd';
import {
    SaveOutlined, PlusSquareOutlined, BorderOutlined, LineOutlined,
    DeleteOutlined, UndoOutlined, RedoOutlined, HomeOutlined
} from '@ant-design/icons';
import { projects } from '../api';

const { Option } = Select;

function CanvasEditor({ currentUser }) {
    const { projectId } = useParams();
    const navigate = useNavigate();
    const canvasRef = useRef(null);
    const fabricCanvasRef = useRef(null); // Fabric.js canvas 实例
    const [loading, setLoading] = useState(false);
    const [activeTool, setActiveTool] = useState(null); // 当前激活的工具: 'rect', 'line'
    const [selectedObject, setSelectedObject] = useState(null); // 当前选中的Fabric对象
    const [objectProperties, setObjectProperties] = useState({}); // 选中对象的属性
    const [history, setHistory] = useState([]); // 撤销/重做历史
    const [historyPointer, setHistoryPointer] = useState(-1);

    const CANVAS_WIDTH = 1200;
    const CANVAS_HEIGHT = 800;

    const saveCanvasState = useCallback(() => {
        if (fabricCanvasRef.current) {
            const json = fabricCanvasRef.current.toJSON();
            const newHistory = history.slice(0, historyPointer + 1);
            newHistory.push(json);
            setHistory(newHistory);
            setHistoryPointer(newHistory.length - 1);
        }
    }, [history, historyPointer]);

    useEffect(() => {
        fabricCanvasRef.current = new fabric.Canvas(canvasRef.current, {
            width: CANVAS_WIDTH,
            height: CANVAS_HEIGHT,
            backgroundColor: '#f0f0f0',
            selection: true, 
        });

        const canvas = fabricCanvasRef.current;

        // 加载项目数据
        const loadProject = async () => {
            setLoading(true);
            try {
                const response = await projects.getById(projectId, currentUser.id);
                const project = response.data;
                if (project.canvasData && project.canvasData !== "{}") {
                    canvas.loadFromJSON(JSON.parse(project.canvasData), () => {
                        canvas.renderAll();
                        saveCanvasState(); // 加载后保存初始状态到历史
                    });
                } else {
                    saveCanvasState(); // 空画布也保存初始状态
                }
            } catch (error) {
                message.error('加载项目失败: ' + (error.response?.data || error.message));
                navigate('/projects'); // 加载失败返回项目列表
            } finally {
                setLoading(false);
            }
        };

        loadProject();

        // 监听对象选择事件
        canvas.on('selection:created', (e) => {
            setSelectedObject(e.selected[0]);
            setObjectProperties(e.selected[0].toObject());
        });
        canvas.on('selection:updated', (e) => {
            setSelectedObject(e.selected[0]);
            setObjectProperties(e.selected[0].toObject());
        });
        canvas.on('selection:cleared', () => {
            setSelectedObject(null);
            setObjectProperties({});
        });

        // 监听对象修改事件，保存历史记录
        canvas.on('object:modified', () => {
            saveCanvasState();
        });
        canvas.on('object:added', () => {
            saveCanvasState();
        });
        canvas.on('object:removed', () => {
            saveCanvasState();
        });

        // 清理函数
        return () => {
            canvas.dispose();
        };
    }, [projectId, currentUser, navigate, saveCanvasState]);

    // 处理工具激活
    useEffect(() => {
        const canvas = fabricCanvasRef.current;
        if (!canvas) return;

        let drawingObject = null;
        let isDrawing = false;

        const onMouseDown = (o) => {
            if (!activeTool) return;
            isDrawing = true;
            const pointer = canvas.getPointer(o.e);
            const points = [pointer.x, pointer.y, pointer.x, pointer.y];

            if (activeTool === 'rect') {
                drawingObject = new fabric.Rect({
                    left: pointer.x,
                    top: pointer.y,
                    width: 0,
                    height: 0,
                    fill: 'rgba(255,0,0,0.5)',
                    stroke: 'red',
                    strokeWidth: 2,
                    selectable: true,
                    cornerColor: 'blue',
                    hasControls: true,
                    data: { type: 'building', floors: 1, material: 'concrete' } // 自定义数据
                });
            } else if (activeTool === 'line') {
                drawingObject = new fabric.Line(points, {
                    strokeWidth: 5,
                    fill: 'blue',
                    stroke: 'blue',
                    originX: 'center',
                    originY: 'center',
                    selectable: true,
                    hasControls: true,
                    data: { type: 'road', width: 10, roadType: 'main' } // 自定义数据
                });
            }
            if (drawingObject) {
                canvas.add(drawingObject);
            }
        };

        const onMouseMove = (o) => {
            if (!isDrawing || !drawingObject) return;
            const pointer = canvas.getPointer(o.e);
            if (activeTool === 'rect') {
                drawingObject.set({
                    width: Math.abs(pointer.x - drawingObject.left),
                    height: Math.abs(pointer.y - drawingObject.top)
                });
            } else if (activeTool === 'line') {
                drawingObject.set({ x2: pointer.x, y2: pointer.y });
            }
            canvas.renderAll();
        };

        const onMouseUp = () => {
            if (isDrawing && drawingObject) {
                if (drawingObject.width < 5 || drawingObject.height < 5) { // 避免画出太小的对象
                    canvas.remove(drawingObject);
                }
                canvas.discardActiveObject(); // 清除当前选择，让新画的对象被选中
                canvas.setActiveObject(drawingObject);
                canvas.renderAll();
                saveCanvasState(); // 画完后保存状态
            }
            isDrawing = false;
            drawingObject = null;
            setActiveTool(null); // 画完后取消工具激活
        };

        if (activeTool) {
            canvas.on('mouse:down', onMouseDown);
            canvas.on('mouse:move', onMouseMove);
            canvas.on('mouse:up', onMouseUp);
            canvas.selection = false; // 禁用选择
        } else {
            canvas.off('mouse:down', onMouseDown);
            canvas.off('mouse:move', onMouseMove);
            canvas.off('mouse:up', onMouseUp);
            canvas.selection = true; // 启用选择
        }

        return () => {
            canvas.off('mouse:down', onMouseDown);
            canvas.off('mouse:move', onMouseMove);
            canvas.off('mouse:up', onMouseUp);
        };
    }, [activeTool, saveCanvasState]);


    // 更新选中对象的属性
    useEffect(() => {
        if (selectedObject) {
            setObjectProperties(selectedObject.toObject());
            // 额外处理自定义数据
            if (selectedObject.data) {
                setObjectProperties(prev => ({ ...prev, ...selectedObject.data }));
            }
        } else {
            setObjectProperties({});
        }
    }, [selectedObject]);

    const handlePropertyChange = (key, value) => {
        if (!selectedObject) return;

        const canvas = fabricCanvasRef.current;
        let newProps = { [key]: value };

        if (key === 'floors' || key === 'material' || key === 'width' || key === 'roadType') {
            // 更新自定义数据
            selectedObject.set('data', { ...selectedObject.data, [key]: value });
            newProps = { data: { ...selectedObject.data, [key]: value } };
        } else {
            selectedObject.set(key, value);
        }

        canvas.renderAll();
        setObjectProperties(prev => ({ ...prev, ...newProps }));
        saveCanvasState(); // 属性改变后保存状态
    };

    // 保存项目
    const handleSaveProject = async () => {
        setLoading(true);
        try {
            const canvasJson = JSON.stringify(fabricCanvasRef.current.toJSON());
            await projects.update(projectId, { canvasData: canvasJson }, currentUser.id);
            message.success('项目保存成功！');
        } catch (error) {
            message.error('保存项目失败: ' + (error.response?.data || error.message));
        } finally {
            setLoading(false);
        }
    };

    // 删除选中对象
    const handleDeleteObject = () => {
        if (selectedObject) {
            fabricCanvasRef.current.remove(selectedObject);
            setSelectedObject(null);
            saveCanvasState(); // 删除后保存状态
        }
    };

    // 撤销
    const handleUndo = () => {
        if (historyPointer > 0) {
            const newPointer = historyPointer - 1;
            setHistoryPointer(newPointer);
            fabricCanvasRef.current.loadFromJSON(history[newPointer], () => {
                fabricCanvasRef.current.renderAll();
                fabricCanvasRef.current.discardActiveObject();
                setSelectedObject(null);
            });
        } else {
            message.info('已经是第一步了。');
        }
    };

    // 重做
    const handleRedo = () => {
        if (historyPointer < history.length - 1) {
            const newPointer = historyPointer + 1;
            setHistoryPointer(newPointer);
            fabricCanvasRef.current.loadFromJSON(history[newPointer], () => {
                fabricCanvasRef.current.renderAll();
                fabricCanvasRef.current.discardActiveObject();
                setSelectedObject(null);
            });
        } else {
            message.info('已经是最后一步了。');
        }
    };

    return (
        <div style={{ display: 'flex', gap: '20px' }}>
            <div style={{ flex: '0 0 200px' }}>
                <Card title="工具箱" size="small">
                    <Space direction="vertical" style={{ width: '100%' }}>
                        <Button
                            icon={<BorderOutlined />}
                            onClick={() => setActiveTool(activeTool === 'rect' ? null : 'rect')}
                            type={activeTool === 'rect' ? 'primary' : 'default'}
                            block
                        >
                            绘制建筑 (矩形)
                        </Button>
                        <Button
                            icon={<LineOutlined />}
                            onClick={() => setActiveTool(activeTool === 'line' ? null : 'line')}
                            type={activeTool === 'line' ? 'primary' : 'default'}
                            block
                        >
                            绘制道路 (线条)
                        </Button>
                        <Divider />
                        <Button icon={<DeleteOutlined />} onClick={handleDeleteObject} disabled={!selectedObject} block danger>
                            删除选中对象
                        </Button>
                        <Divider />
                        <Button icon={<UndoOutlined />} onClick={handleUndo} disabled={historyPointer <= 0} block>
                            撤销
                        </Button>
                        <Button icon={<RedoOutlined />} onClick={handleRedo} disabled={historyPointer >= history.length - 1} block>
                            重做
                        </Button>
                        <Divider />
                        <Button icon={<SaveOutlined />} onClick={handleSaveProject} loading={loading} block type="primary">
                            保存项目
                        </Button>
                        <Button icon={<HomeOutlined />} onClick={() => navigate('/projects')} block>
                            返回项目列表
                        </Button>
                    </Space>
                </Card>

                <Card title="对象属性" size="small" style={{ marginTop: '20px' }}>
                    {!selectedObject ? (
                        <p>请选择一个对象进行编辑。</p>
                    ) : (
                        <Space direction="vertical" style={{ width: '100%' }}>
                            <p>类型: {selectedObject.type}</p>
                            {/* 矩形特有属性 */}
                            {selectedObject.type === 'rect' && (
                                <>
                                    <label>楼层数:</label>
                                    <InputNumber
                                        min={1}
                                        value={objectProperties.floors || 1}
                                        onChange={(value) => handlePropertyChange('floors', value)}
                                        style={{ width: '100%' }}
                                    />
                                    <label>材质:</label>
                                    <Select
                                        value={objectProperties.material || 'concrete'}
                                        onChange={(value) => handlePropertyChange('material', value)}
                                        style={{ width: '100%' }}
                                    >
                                        <Option value="concrete">混凝土</Option>
                                        <Option value="glass">玻璃</Option>
                                        <Option value="brick">砖块</Option>
                                    </Select>
                                </>
                            )}
                            {/* 线条特有属性 */}
                            {selectedObject.type === 'line' && (
                                <>
                                    <label>道路宽度:</label>
                                    <InputNumber
                                        min={1}
                                        value={objectProperties.width || 10}
                                        onChange={(value) => handlePropertyChange('width', value)}
                                        style={{ width: '100%' }}
                                    />
                                    <label>道路类型:</label>
                                    <Select
                                        value={objectProperties.roadType || 'main'}
                                        onChange={(value) => handlePropertyChange('roadType', value)}
                                        style={{ width: '100%' }}
                                    >
                                        <Option value="main">主干道</Option>
                                        <Option value="secondary">次干道</Option>
                                        <Option value="path">小径</Option>
                                    </Select>
                                </>
                            )}
                            {/* 共同属性，例如颜色、位置等 */}
                            <label>填充颜色:</label>
                            <Input
                                type="color"
                                value={objectProperties.fill || '#ff0000'}
                                onChange={(e) => handlePropertyChange('fill', e.target.value)}
                                style={{ width: '100%' }}
                            />
                            <label>边框颜色:</label>
                            <Input
                                type="color"
                                value={objectProperties.stroke || '#ff0000'}
                                onChange={(e) => handlePropertyChange('stroke', e.target.value)}
                                style={{ width: '100%' }}
                            />
                            <label>边框宽度:</label>
                            <InputNumber
                                min={0}
                                value={objectProperties.strokeWidth || 1}
                                onChange={(value) => handlePropertyChange('strokeWidth', value)}
                                style={{ width: '100%' }}
                            />
                            {/* 可以添加更多通用属性，如 left, top, scaleX, scaleY, angle 等 */}
                        </Space>
                    )}
                </Card>
            </div>

            <div style={{ flex: 1 }}>
                <Card
                    title={`项目编辑: ${projectId}`}
                    extra={
                        <Space>
                            <Tooltip title="将2D数据转换为3D模型 (待实现)">
                                <Button icon={<PlusSquareOutlined />} disabled>
                                    生成3D模型
                                </Button>
                            </Tooltip>
                        </Space>
                    }
                >
                    <div className="canvas-container" style={{ width: CANVAS_WIDTH, height: CANVAS_HEIGHT }}>
                        <canvas ref={canvasRef} id="main-canvas" />
                    </div>
                </Card>
            </div>
        </div>
    );
}

export default CanvasEditor;