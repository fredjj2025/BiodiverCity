/**
 * 增强版地图模块
 * 包含错误处理和备用方案
 */

class EnhancedMap {
    constructor() {
        this.mapContainer = 'map-container';
        this.map = null;
        this.isInitialized = false;
        this.fallbackDisplayed = false;
        
        // 绿地数据（优先从飞书云函数动态加载，无数据时使用默认示例）
        this.greenSpaces = []; // 由 loadMarkersFromSCF() 动态填充
        this.defaultMarkers = [
            {name: "中央公园", lng: 116.404, lat: 39.915, description: "北京市中心的大型城市公园"},
            {name: "西山绿地", lng: 116.184, lat: 39.935, description: "西山脚下的生态绿地"},
            {name: "南湖生态园", lng: 116.304, lat: 39.845, description: "南部的湿地生态园区"},
            {name: "北城森林公园", lng: 116.504, lat: 39.985, description: "北部的大型森林公园"},
            {name: "东郊湿地", lng: 116.524, lat: 39.875, description: "东郊的天然湿地保护区"}
        ];
    }

    /**
     * 初始化地图
     */
    async init() {
        console.log('开始初始化增强版地图...');
        
        try {
            // 检查天地图API是否加载
            if (typeof T === 'undefined') {
                throw new Error('天地图API未加载');
            }
            
            // 创建地图实例
            this.map = new T.Map(this.mapContainer);
            
            // 设置地图中心点和缩放级别
            this.map.centerAndZoom(new T.LngLat(116.404, 39.915), 11);
            
            // 添加地图控件
            this.addMapControls();
            
            // 从飞书云函数加载绿地标注点
            await this.loadMarkersFromSCF();
            
            // 添加绿地标记
            this.addGreenSpaceMarkers();
            
            // 添加地图事件监听
            this.addMapEvents();
            
            this.isInitialized = true;
            console.log('✅ 地图初始化成功');
            
            // 显示成功消息
            this.showMapStatus('success', '地图加载成功！点击标记点查看绿地信息。');
            
        } catch (error) {
            console.error('❌ 地图初始化失败:', error);
            this.showFallbackMap();
        }
    }

    /**
     * 从飞书云函数加载绿地标注点
     * 有真实数据时使用飞书数据，无数据时使用默认示例点
     */
    async loadMarkersFromSCF() {
        try {
            if (typeof window.feishuService !== 'undefined') {
                const markers = await window.feishuService.getMapMarkers();
                
                if (markers && markers.length > 0) {
                    this.greenSpaces = markers.map(m => ({
                        name: m.name,
                        lng: m.lng,
                        lat: m.lat,
                        description: `${m.city || ''} ${m.type || ''} · 物种: ${m.species?.total || m.birds || 0}种`,
                        species: m.species,
                        city: m.city,
                        type: m.type,
                        source: m.source
                    }));
                    console.log(`✅ 从飞书加载了 ${markers.length} 个标注点`);
                    return;
                }
            }
        } catch (error) {
            console.warn('从云函数加载标注点失败，使用默认数据:', error);
        }
        
        // 飞书表格无数据时，使用默认示例
        this.greenSpaces = [...this.defaultMarkers];
        console.log('ℹ️ 使用默认标注点（飞书表格暂无数据）');
    }

    /**
     * 添加地图控件
     */
    addMapControls() {
        try {
            // 添加缩放控件
            const zoomControl = new T.Control.Zoom();
            this.map.addControl(zoomControl);
            
            // 添加比例尺控件
            const scaleControl = new T.Control.Scale();
            this.map.addControl(scaleControl);
            
            // 添加地图类型控件
            const mapTypeControl = new T.Control.MapType();
            this.map.addControl(mapTypeControl);
            
            console.log('地图控件添加成功');
        } catch (error) {
            console.warn('添加地图控件失败:', error);
        }
    }

    /**
     * 添加绿地标记点
     */
    addGreenSpaceMarkers() {
        this.greenSpaces.forEach((space, index) => {
            try {
                // 创建标记点
                const marker = new T.Marker(new T.LngLat(space.lng, space.lat));
                
                // 创建信息窗口内容
                const infoContent = `
                    <div style="padding: 10px; min-width: 200px;">
                        <h3 style="margin: 0 0 8px 0; color: #2e7d32;">${space.name}</h3>
                        <p style="margin: 0 0 8px 0; color: #666;">${space.description}</p>
                        <div style="font-size: 12px; color: #999;">
                            <p style="margin: 2px 0;">经度: ${space.lng}</p>
                            <p style="margin: 2px 0;">纬度: ${space.lat}</p>
                        </div>
                    </div>
                `;
                
                // 创建信息窗口
                const infoWindow = new T.InfoWindow();
                infoWindow.setContent(infoContent);
                
                // 添加点击事件
                marker.addEventListener("click", () => {
                    marker.openInfoWindow(infoWindow);
                });
                
                // 添加到地图
                this.map.addOverLay(marker);
                
                console.log(`✅ 添加标记点: ${space.name}`);
                
            } catch (error) {
                console.error(`❌ 添加标记点失败 (${space.name}):`, error);
            }
        });
    }

    /**
     * 添加地图事件监听
     */
    addMapEvents() {
        try {
            // 地图点击事件
            this.map.addEventListener("click", (e) => {
                const lnglat = e.lnglat;
                console.log(`地图点击位置: 经度 ${lnglat.lng}, 纬度 ${lnglat.lat}`);
            });
            
            // 地图缩放事件
            this.map.addEventListener("zoomend", () => {
                const zoom = this.map.getZoom();
                console.log(`地图缩放级别: ${zoom}`);
            });
            
            console.log('地图事件监听添加成功');
        } catch (error) {
            console.warn('添加地图事件监听失败:', error);
        }
    }

    /**
     * 显示备用地图
     */
    showFallbackMap() {
        if (this.fallbackDisplayed) return;
        
        const container = document.getElementById(this.mapContainer);
        if (!container) {
            console.error('找不到地图容器');
            return;
        }
        
        container.innerHTML = `
            <div style="
                height: 100%;
                background: linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%);
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                border-radius: 8px;
                color: #2e7d32;
                text-align: center;
                padding: 20px;
                box-sizing: border-box;
            ">
                <div style="font-size: 48px; margin-bottom: 20px;">🗺️</div>
                <h3 style="margin: 0 0 15px 0; color: #1b5e20;">绿地分布图</h3>
                <p style="margin: 0 0 20px 0; color: #388e3c; line-height: 1.6;">
                    地图服务暂时不可用，以下是绿地位置信息：
                </p>
                <div style="
                    background: white;
                    padding: 15px;
                    border-radius: 8px;
                    width: 100%;
                    max-width: 400px;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.1);
                ">
                    ${this.greenSpaces.map(space => `
                        <div style="
                            padding: 8px 0;
                            border-bottom: 1px solid #e0e0e0;
                            text-align: left;
                        ">
                            <strong style="color: #2e7d32;">${space.name}</strong><br>
                            <small style="color: #666;">
                                ${space.description}<br>
                                坐标: ${space.lng}, ${space.lat}
                            </small>
                        </div>
                    `).join('')}
                </div>
                <button onclick="location.reload()" style="
                    margin-top: 15px;
                    background: #2e7d32;
                    color: white;
                    border: none;
                    padding: 8px 16px;
                    border-radius: 4px;
                    cursor: pointer;
                ">重新加载地图</button>
            </div>
        `;
        
        this.fallbackDisplayed = true;
        console.log('显示备用地图界面');
    }

    /**
     * 显示地图状态消息
     */
    showMapStatus(type, message) {
        const container = document.getElementById(this.mapContainer);
        if (!container) return;
        
        // 创建状态消息元素
        const statusDiv = document.createElement('div');
        statusDiv.style.cssText = `
            position: absolute;
            top: 10px;
            right: 10px;
            background: ${type === 'success' ? '#4caf50' : '#f44336'};
            color: white;
            padding: 8px 12px;
            border-radius: 4px;
            font-size: 12px;
            z-index: 1000;
            box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        `;
        statusDiv.textContent = message;
        
        // 设置相对定位以便状态消息正确定位
        container.style.position = 'relative';
        container.appendChild(statusDiv);
        
        // 3秒后自动移除消息
        setTimeout(() => {
            if (statusDiv.parentNode) {
                statusDiv.parentNode.removeChild(statusDiv);
            }
        }, 3000);
    }

    /**
     * 获取地图状态
     */
    getStatus() {
        return {
            isInitialized: this.isInitialized,
            fallbackDisplayed: this.fallbackDisplayed,
            greenSpacesCount: this.greenSpaces.length
        };
    }

    /**
     * 手动重新初始化地图
     */
    reinitialize() {
        this.isInitialized = false;
        this.fallbackDisplayed = false;
        this.map = null;
        
        // 清空容器
        const container = document.getElementById(this.mapContainer);
        if (container) {
            container.innerHTML = '';
        }
        
        // 重新初始化
        this.init();
    }
}

// 创建全局地图实例
window.enhancedMap = new EnhancedMap();

// 增强版地图初始化函数
window.initEnhancedMap = function() {
    console.log('启动增强版地图初始化...');
    window.enhancedMap.init();
};

// 导出类供其他模块使用
if (typeof module !== 'undefined' && module.exports) {
    module.exports = EnhancedMap;
}