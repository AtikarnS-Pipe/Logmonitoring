const axios = require('axios');

class ConfigLoader {
  constructor() {
    this.baseURL = process.env.BACKEND_URL || 'http://localhost:5007';
    this.refreshInterval = parseInt(process.env.CONFIG_REFRESH_INTERVAL) || 30000; // 30 seconds
    this.sites = [];
    this.lastUpdated = null;
    this.isLoading = false;
  }

  async loadSites() {
    if (this.isLoading) {
      console.log('Already loading sites, waiting...');
      return this.sites;
    }

    try {
      this.isLoading = true;
      console.log('🔄 Loading sites configuration from backend...');
      
      const response = await axios.get(`${this.baseURL}/backapi/login/`, {
        timeout: 10000,
        headers: {
          'Content-Type': 'application/json'
        }
      });
      // console.log('Response from backend:', response.data);
      if (response.data.success) {
        this.sites = response.data.data;
        this.lastUpdated = new Date();
        console.log(`✅ Loaded ${this.sites.length} sites from backend`);
        
        // Log site names for debugging
        this.sites.forEach((site, index) => {
          console.log(`  ${index + 1}. ${site.name} - ${site.login_test_url}`);
        });
        
        return this.sites;
      } else {
        throw new Error(response.data.message || 'Failed to load sites');
      }
    } catch (error) {
      console.error('❌ Error loading sites from backend:', error.message);
      
      // Fallback to static config if API fails
      // if (this.sites.length === 0) {
      //   console.log('🔄 Falling back to static configuration...');
      //   const staticConfig = require('../sites.config.js');
      //   this.sites = staticConfig.sites || [];
      //   console.log(`⚠️ Using ${this.sites.length} static sites as fallback`);
      // }
      
      return this.sites;
    } finally {
      this.isLoading = false;
    }
  }

  async refreshSites() {
    const now = new Date();
    const timeSinceLastUpdate = this.lastUpdated ? now - this.lastUpdated : Infinity;
    
    if (timeSinceLastUpdate >= this.refreshInterval || this.sites.length === 0) {
      console.log('🔄 Refreshing sites configuration...');
      return await this.loadSites();
    } else {
      console.log(`ℹ️ Sites last updated ${Math.round(timeSinceLastUpdate / 1000)}s ago, skipping refresh`);
      return this.sites;
    }
  }

  // startAutoRefresh() {
  //   console.log(`🔄 Starting auto-refresh every ${this.refreshInterval / 1000}s`);
    
  //   setInterval(async () => {
  //     try {
  //       await this.loadSites();
  //     } catch (error) {
  //       console.error('❌ Auto-refresh failed:', error.message);
  //     }
  //   }, this.refreshInterval);
  // }

  getSites() {
    return this.sites;
  }

  getSiteById(id) {
    return this.sites.find(site => site._id === id);
  }

  getSiteByName(name) {
    return this.sites.find(site => site.name === name);
  }

  getStats() {
    return {
      totalSites: this.sites.length,
      lastUpdated: this.lastUpdated,
      msEnabledSites: this.sites.filter(s => s.ms?.enabled).length,
      localOnlySites: this.sites.filter(s => !s.ms?.enabled).length
    };
  }
  
  postLogs(data){
    return axios.post(`${this.baseURL}/backapi/logs`, data, {
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json'
      }
    });
  }
}

// Create singleton instance
const configLoader = new ConfigLoader();

module.exports = configLoader;