import React, { useState, useEffect, useMemo, useCallback } from "react";
import ReactApexChart from "react-apexcharts";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ExternalLink } from "lucide-react";

const ApexChart = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const projectId = location.state?.projectId;
  const serverName = location.state?.serverName;
  const serverUrl = location.state?.serverUrl; // เพิ่มการรับ URL

  console.log("Received projectId from state:", projectId);
  console.log("Received serverName from state:", serverName);
  console.log("Received serverUrl from state:", serverUrl);

  // Error type descriptions for hover tooltip
  // const Hover = [
  //   { step: 'VERIFICATION_LOCAL_LOGIN', description: 'Local login verification failed' },
  //   { step: 'MICROSOFT_SSO', description: 'Microsoft SSO authentication failed' },
  //   { step: 'CLOUDFLARE_CHECK', description: 'Cloudflare security check failed' },
  //   { step: 'DETECT_WORD_VERIFICATION', description: 'The word is invalid' },
  //   { step: 'INITIALIZING', description: 'An unknown error occurred' },
  //   { step: 'NAVIGATION', description: 'An unknown error occurred' },
  //   { step: 'LOCAL_LOGIN', description: 'An unknown error occurred' },
  // ];

  // Redirect back if no projectId provided
  useEffect(() => {
    if (!projectId) {
      console.log("No projectId found, redirecting back to login status");
      navigate("/dashboard/loginstatus");
    }
  }, [projectId, navigate]);

  const [state, setState] = useState({
    series: [
      {
        data: [0], // เริ่มต้นด้วย 0 แทน mock data
        name: "No failed login attempts",
      },
    ],
    options: {
      chart: {
        type: "bar",
        height: 350,
        animations: {
          enabled: true,
          easing: "easeinout",
          speed: 800,
        },
      },
      colors: ["#e20505"],
      plotOptions: {
        bar: {
          borderRadius: 8,
          borderRadiusApplication: "end", // 👈 โค้งเฉพาะขวา
          borderRadiusWhenStacked: "last",
          horizontal: true,
        },
      },
      dataLabels: {
        enabled: true,
        style: {
          fontSize: "14px",
          fontWeight: "bold",
          colors: ["#FFFFFF"],
        },
        offsetX: 10,
        formatter: function (val) {
          return val;
        },
      },
      xaxis: {
        categories: [
          "NO_FAILED_ATTEMPTS", // เริ่มต้นด้วยข้อความนี้
        ],
      },
    },
  });

  const [connectionStatus, setConnectionStatus] = useState("Disconnected");
  const [lastUpdate, setLastUpdate] = useState(null);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [failedLogs, setFailedLogs] = useState([]);
  const [isUpdating, setIsUpdating] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10); // แสดง 10 รายการต่อหน้า

  // Keep track of the initial/fallback data
  const fallbackData = [0]; // เปลี่ยนเป็น 0 แทน mock data

  // ฟังก์ชันนับจำนวน failed และสร้าง top 5
  const processFailedData = useCallback((failedLogsData) => {
    if (!failedLogsData || failedLogsData.length === 0) {
      return {
        chartData: [0],
        categories: ["NO_FAILED_ATTEMPTS"],
      };
    }

    // นับจำนวน failed ตาม failedStep
    const failedCounts = {};
    failedLogsData.forEach((log) => {
      const step = log.failedStep || "UNKNOWN_ERROR";
      failedCounts[step] = (failedCounts[step] || 0) + 1;
    });

    // แปลงเป็น array และเรียงจากมากไปน้อย
    const sortedFailedSteps = Object.entries(failedCounts)
      .sort(([, a], [, b]) => b - a) // เรียงจากมากไปน้อย
      .slice(0, 5); // เอาแค่ top 5

    // ถ้ามีข้อมูล failed ให้ใช้ข้อมูลจริง
    if (sortedFailedSteps.length > 0) {
      return {
        chartData: sortedFailedSteps.map(([step, count]) => count),
        categories: sortedFailedSteps.map(([step, count]) => step),
      };
    }

    // ถ้าไม่มีข้อมูล failed ให้ใช้ fallback
    return {
      chartData: [0], // แสดง 0 เพื่อบอกว่าไม่มี error
      categories: ["NO_FAILED_ATTEMPTS"],
    };
  }, []);

  // useMemo สำหรับ chart options เพื่อป้องกันการ re-render ที่ไม่จำเป็น
  const chartOptions = useMemo(
    () => ({
      chart: {
        type: "bar",
        height: 350,
        animations: {
          enabled: true,
          easing: "easeinout",
          speed: 800,
        },
      },
      colors: ["#e20505"],
      plotOptions: {
        bar: {
          borderRadius: 8,
          borderRadiusApplication: "end",
          borderRadiusWhenStacked: "last",
          horizontal: true,
        },
      },
      dataLabels: {
        enabled: true,
        style: {
          fontSize: "14px",
          fontWeight: "bold",
          colors: ["#FFFFFF"],
        },
        offsetX: 10,
        formatter: function (val) {
          return val;
        },
      },
      xaxis: {
        categories: state.options.xaxis.categories,
      },
      tooltip: {
        custom: function ({ series, seriesIndex, dataPointIndex, w }) {
          const errorType = w.globals.labels[dataPointIndex];
          const count = series[seriesIndex][dataPointIndex];

          // Debug logging
          console.log("Tooltip Debug:");
          console.log("errorType:", errorType);
          console.log("dataPointIndex:", dataPointIndex);
          console.log("w.globals.labels:", w.globals.labels);

          // Error descriptions mapping
          const errorDescriptions = {
            VERIFICATION_LOCAL_LOGIN: "Local login verification failed",
            MICROSOFT_SSO: "Microsoft SSO authentication failed",
            CLOUDFLARE_CHECK: "Cloudflare security check failed",
            DETECT_WORD_VERIFICATION: "The word is invalid",
            INITIALIZING: "System initialization failed",
            NAVIGATION: "Navigation process failed",
            LOCAL_LOGIN: "Local login process failed",
            NO_FAILED_ATTEMPTS: "No failed login attempts detected",
          };

          const description =
            errorDescriptions[errorType] || "Unknown error occurred";
          console.log("Selected description:", description);

          return `
          <div style="background: #ffffffff; color: white; padding: 12px; border-radius: 8px; box-shadow: 0 10px 25px rgba(0,0,0,0.3); max-width: 250px; font-family: system-ui, -apple-system, sans-serif;">
            <div style="font-weight: 600; color: #ef4444; margin-bottom: 8px; font-size: 14px;">${errorType}</div>
            <div style="color: #9c9fa4ff; margin-bottom: 8px; font-size: 12px; line-height: 1.4;">${description}</div>
            <div style="font-size: 16px; font-weight: bold;">
              <span style="color: #ef4444;">${count}</span> 
              <span style="color: #9ca3af; font-size: 12px;">failed attempts</span>
            </div>
          </div>
        `;
        },
      },
    }),
    [state.options.xaxis.categories]
  );

  // useMemo สำหรับ chart series เพื่อป้องกันการ re-render ที่ไม่จำเป็น
  const chartSeries = useMemo(() => {
    if (state.series.length > 0 && state.series[0].data.length > 0) {
      return state.series;
    }
    return [
      {
        data: fallbackData,
        name: "No failed login attempts",
      },
    ];
  }, [state.series, fallbackData]);

  useEffect(() => {
    let eventSource = null;
    let heartbeatInterval = null;
    let reconnectTimeout = null;
    let dataCheckInterval = null;

    const connectSSE = () => {
      try {
        // ล้าง timeout เก่า
        if (reconnectTimeout) {
          clearTimeout(reconnectTimeout);
        }

        // เชื่อมต่อ SSE พร้อมส่ง projectId
        const sseUrl = projectId
          ? `/backapi/logs?projectId=${encodeURIComponent(projectId)}`
          : "/backapi/logs";
        console.log("SSE URL:", sseUrl);

        eventSource = new EventSource(sseUrl);
        setConnectionStatus("Connecting...");
        console.log("Attempting SSE connection with projectId:", projectId);

        eventSource.onopen = () => {
          console.log("SSE Connection opened successfully");
          setConnectionStatus("Connected");
          setReconnectAttempts(0);

          // เริ่ม heartbeat check ทุก 30 วินาที
          heartbeatInterval = setInterval(() => {
            if (eventSource && eventSource.readyState === EventSource.OPEN) {
              console.log("SSE Connection is alive");
            } else {
              console.log("SSE Connection seems dead, reconnecting...");
              if (heartbeatInterval) {
                clearInterval(heartbeatInterval);
              }
              connectSSE();
            }
          }, 30000);

          // เริ่ม data check ทุก 60 วินาที เพื่อให้แน่ใจว่ากราฟยังมีข้อมูล
          dataCheckInterval = setInterval(() => {
            setState((prevState) => {
              // ถ้าไม่มีข้อมูลหรือข้อมูลหาย ให้ใช้ fallback data
              if (
                !prevState.series ||
                !prevState.series[0] ||
                !prevState.series[0].data ||
                prevState.series[0].data.length === 0
              ) {
                console.log("Chart data is missing, restoring fallback data");
                return {
                  ...prevState,
                  series: [
                    {
                      data: [0],
                      name: "No failed login attempts",
                    },
                  ],
                  options: {
                    ...prevState.options,
                    xaxis: {
                      ...prevState.options.xaxis,
                      categories: ["NO_FAILED_ATTEMPTS"],
                    },
                  },
                };
              }
              return prevState;
            });
          }, 60000);
        };

        eventSource.onmessage = (event) => {
          console.log("Raw SSE event received:", event);
          console.log("Event data:", event.data);
          console.log("Event type:", event.type);
          console.log("Ready state:", eventSource.readyState);

          try {
            // ลองแปลง JSON
            const data = JSON.parse(event.data);
            console.log("Parsed SSE data:", data);

            // อัปเดตข้อมูลกราฟ - เฉพาะข้อมูล failed logs เท่านั้น
            if (data.success && data.data && Array.isArray(data.data)) {
              console.log("Received log data from backend:", data.data);
              // กรอง logs ที่ status เป็น failed เท่านั้น
              const failed = data.data.filter((log) => log.status === "failed");
              console.log("Filtered failed logs:", failed);

              // อัปเดต failedLogs โดยตรวจสอบว่าข้อมูลเปลี่ยนแปลงหรือไม่
              setFailedLogs((prevLogs) => {
                const currentIds = new Set(prevLogs.map((log) => log._id));
                const newIds = new Set(failed.map((log) => log._id));

                // ถ้าข้อมูลเปลี่ยนแปลง ให้อัปเดต
                if (
                  currentIds.size !== newIds.size ||
                  [...currentIds].some((id) => !newIds.has(id)) ||
                  [...newIds].some((id) => !currentIds.has(id))
                ) {
                  return failed;
                }
                return prevLogs;
              });

              setLastUpdate(new Date().toLocaleTimeString());
            } else {
              console.log("Unknown data format or not failed logs data:", data);
            }
          } catch (error) {
            console.error("Error parsing SSE data:", error);
            // ถ้าไม่ใช่ JSON ลองใช้ข้อมูลตรงๆ
            console.log("Trying to use raw data:", event.data);
          }
        };

        // เพิ่ม event listeners สำหรับ custom events
        eventSource.addEventListener("error-update", (event) => {
          console.log("Custom error-update event:", event);
          try {
            const data = JSON.parse(event.data);
            setState((prevState) => ({
              ...prevState,
              series: [
                {
                  data: data.counts || data.errorCounts || data,
                  name: "Failed login attempts",
                },
              ],
            }));
            setLastUpdate(new Date().toLocaleTimeString());
          } catch (error) {
            console.error("Error parsing custom event:", error);
          }
        });

        eventSource.addEventListener("logs", (event) => {
          console.log("Custom logs event:", event);
          try {
            const data = JSON.parse(event.data);
            // ถ้าเป็นข้อมูล log แบบใหม่
            if (data.success && data.data && Array.isArray(data.data)) {
              const failed = data.data.filter((log) => log.status === "failed");

              // อัปเดต failedLogs โดยตรวจสอบความเปลี่ยนแปลง
              setFailedLogs((prevLogs) => {
                const currentIds = new Set(prevLogs.map((log) => log._id));
                const newIds = new Set(failed.map((log) => log._id));

                if (
                  currentIds.size !== newIds.size ||
                  [...currentIds].some((id) => !newIds.has(id)) ||
                  [...newIds].some((id) => !currentIds.has(id))
                ) {
                  return failed;
                }
                return prevLogs;
              });
            } else {
              setState((prevState) => ({
                ...prevState,
                series: [
                  {
                    data: data.counts || data.errorCounts || data,
                    name: "Failed login attempts",
                  },
                ],
              }));
            }
            setLastUpdate(new Date().toLocaleTimeString());
          } catch (error) {
            console.error("Error parsing logs event:", error);
          }
        });

        eventSource.onerror = (error) => {
          console.error("SSE Error:", error);
          console.log("EventSource readyState:", eventSource?.readyState);
          setConnectionStatus("Error - Reconnecting...");
          setReconnectAttempts((prev) => prev + 1);

          // ล้าง intervals
          if (heartbeatInterval) {
            clearInterval(heartbeatInterval);
            heartbeatInterval = null;
          }

          if (dataCheckInterval) {
            clearInterval(dataCheckInterval);
            dataCheckInterval = null;
          }

          // ปิดการเชื่อมต่อเก่า
          if (eventSource) {
            eventSource.close();
          }

          // Exponential backoff: เริ่มที่ 1 วินาที แล้วเพิ่มขึ้นเรื่อยๆ แต่ไม่เกิน 30 วินาที
          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000);
          console.log(
            `Reconnecting in ${delay / 1000} seconds (attempt ${
              reconnectAttempts + 1
            })`
          );

          reconnectTimeout = setTimeout(() => {
            connectSSE();
          }, delay);
        };
      } catch (error) {
        console.error("Failed to create SSE connection:", error);
        setConnectionStatus("Failed to connect");
        setReconnectAttempts((prev) => prev + 1);

        // ลองเชื่อมใหม่หลัง 5 วินาที
        reconnectTimeout = setTimeout(() => {
          connectSSE();
        }, 5000);
      }
    };

    // เริ่มเชื่อมต่อ
    connectSSE();

    // เพิ่มการทดสอบด้วย mock failed data (สำหรับการพัฒนา)
    // ถ้าต้องการทดสอบสามารถ uncomment บรรทัดด้านล่าง
    /*
    setTimeout(() => {
      const mockFailedLogs = [
        { _id: '1', failedStep: 'VERIFICATION_LOCAL_LOGIN', status: 'failed' },
        { _id: '2', failedStep: 'VERIFICATION_LOCAL_LOGIN', status: 'failed' },
        { _id: '3', failedStep: 'MICROSOFT_SSO', status: 'failed' },
        { _id: '4', failedStep: 'CLOUDFLARE_CHECK', status: 'failed' },
        { _id: '5', failedStep: 'VERIFICATION_LOCAL_LOGIN', status: 'failed' },
      ];
      console.log('Setting mock failed logs for testing');
      setFailedLogs(mockFailedLogs);
    }, 2000);
    */

    // Cleanup เมื่อ component unmount
    return () => {
      if (heartbeatInterval) {
        clearInterval(heartbeatInterval);
      }
      if (dataCheckInterval) {
        clearInterval(dataCheckInterval);
      }
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
      }
      if (eventSource) {
        eventSource.close();
        setConnectionStatus("Disconnected");
      }
    };
  }, [projectId]); // เพิ่ม projectId เป็น dependency เพื่อ reconnect เมื่อเปลี่ยน projectId

  // useEffect เพื่อประมวลผลข้อมูล failed logs เมื่อมีการเปลี่ยนแปลง
  useEffect(() => {
    console.log("Failed logs changed:", failedLogs);

    if (!isUpdating) {
      setIsUpdating(true);

      // ประมวลผลข้อมูล failed logs ทันที
      const processedData = processFailedData(failedLogs);
      console.log("Processing failed logs for chart:", processedData);

      setState((prevState) => {
        // ตรวจสอบว่าข้อมูลเปลี่ยนแปลงหรือไม่ก่อนอัปเดต
        const currentData = JSON.stringify(prevState.series[0]?.data || []);
        const newData = JSON.stringify(processedData.chartData);
        const currentCategories = JSON.stringify(
          prevState.options.xaxis.categories
        );
        const newCategories = JSON.stringify(processedData.categories);

        console.log("Current data:", currentData);
        console.log("New data:", newData);
        console.log("Current categories:", currentCategories);
        console.log("New categories:", newCategories);

        if (currentData !== newData || currentCategories !== newCategories) {
          console.log("Updating chart with new data");

          // สร้าง series name ตาม error type ที่พบมากที่สุด
          const errorDescriptions = {
            VERIFICATION_LOCAL_LOGIN: "Local login verification failed",
            MICROSOFT_SSO: "Microsoft SSO authentication failed",
            CLOUDFLARE_CHECK: "Cloudflare security check failed",
            DETECT_WORD_VERIFICATION: "The word is invalid",
            INITIALIZING: "System initialization failed",
            NAVIGATION: "Navigation process failed",
            LOCAL_LOGIN: "Local login process failed",
            NO_FAILED_ATTEMPTS: "No failed login attempts",
          };

          const primaryErrorType =
            processedData.categories[0] || "NO_FAILED_ATTEMPTS";
          const seriesName =
            errorDescriptions[primaryErrorType] || "Failed login attempts";

          return {
            ...prevState,
            series: [
              {
                data: processedData.chartData,
                name: seriesName,
              },
            ],
            options: {
              ...prevState.options,
              xaxis: {
                ...prevState.options.xaxis,
                categories: processedData.categories,
              },
            },
          };
        }
        console.log("No changes detected, keeping current state");
        return prevState;
      });

      setIsUpdating(false);
    }
  }, [failedLogs, processFailedData]);

  // คำนวณข้อมูลสำหรับ pagination
  const totalPages = Math.ceil(failedLogs.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentLogs = failedLogs.slice(startIndex, endIndex);

  // ฟังก์ชันสำหรับ navigation
  const goToNextPage = () => {
    if (currentPage < totalPages) {
      setCurrentPage(currentPage + 1);
    }
  };

  const goToPrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };

  const goToPage = (pageNumber) => {
    if (pageNumber >= 1 && pageNumber <= totalPages) {
      setCurrentPage(pageNumber);
    }
  };

  // Reset หน้าเมื่อมีข้อมูลใหม่
  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(1);
    }
  }, [failedLogs.length, totalPages, currentPage]);

  const handleBackClick = () => {
    navigate("/dashboard/loginstatus");
  };

  const handleOpenUrl = () => {
    if (serverUrl) {
      window.open(serverUrl, "_blank");
    }
  };

  return (
    <div id="chart" className="p-4">
      {/* Header with Back button and Project Info */}
      <div className="flex items-center justify-between mb-6">
        {/* Left section (Back button + Project Info) */}
        <div className="flex items-center gap-4 flex-1">
          <button
            onClick={handleBackClick}
            className="flex gap-2 py-2 px-3 bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 
                 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors duration-200 
                 border border-gray-200 dark:border-gray-600"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="text-sm">Back</span>
          </button>

          <div className="flex items-center gap-3 px-4 py-2">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">
                {serverName || "Unknown Project"}
              </h3>
              {serverUrl && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <span>{serverUrl}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Center section */}
        <h4 className="text-xl font-semibold text-center flex-1">
          System Errors Ranked by Occurrence
        </h4>

        {/* Right filler (optional, keeps center aligned) */}
        <div className="flex-1"></div>
      </div>

      <div className="flex flex-col items-center mb-4"></div>
      <ReactApexChart
        options={chartOptions}
        series={chartSeries}
        type="bar"
        height={350}
      />

      {/* Failed Logs Monitor Table */}
      <div className="mt-8">
        <div className="flex justify-between items-center mb-4">
          <h4 className="text-xl font-semibold text-red-600">
            Failed Login Attempts Monitor
          </h4>
          <div className="text-sm text-gray-500">
            {failedLogs.length} failed attempts
            {totalPages > 1 && (
              <span className="ml-2">
                (Page {currentPage} of {totalPages})
              </span>
            )}
          </div>
        </div>

        {failedLogs.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg">
                <thead className="bg-gray-50 dark:bg-gray-700">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                      Date&Time
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                      Server ID
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                      Failed Step
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                      Duration
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                      Error Message
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                  {currentLogs.map((log, index) => (
                    <tr
                      key={log._id || index}
                      className="hover:bg-gray-50 dark:hover:bg-gray-700"
                    >
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                        {log.createdAt
                          ? new Date(log.createdAt).toLocaleString("th-TH", {
                              timeZone: "Asia/Bangkok",
                              year: "numeric",
                              month: "2-digit",
                              day: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit",
                              hour12: false,
                            })
                          : "N/A"}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-sm font-mono text-gray-900 dark:text-gray-100">
                        {log.serverId?.slice(-8) || "N/A"}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400">
                          <div className="w-1.5 h-1.5 bg-red-500 rounded-full mr-1.5"></div>
                          {log.status}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-gray-100">
                        <span className="font-mono text-xs bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
                          {log.failedStep || "N/A"}
                        </span>
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-gray-100">
                        {log.duration ? `${log.duration}s` : "N/A"}
                      </td>
                      <td className="px-4 py-4 text-sm text-gray-900 dark:text-gray-100 max-w-xs">
                        <div className="truncate" title={log.error_message}>
                          {log.error_message || "No error message"}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-4">
                <div className="text-sm text-gray-500 dark:text-gray-400">
                  Showing {startIndex + 1} to{" "}
                  {Math.min(endIndex, failedLogs.length)} of {failedLogs.length}{" "}
                  results
                </div>

                <div className="flex items-center space-x-2">
                  {/* Previous Button */}
                  <button
                    onClick={goToPrevPage}
                    disabled={currentPage === 1}
                    className={`px-3 py-2 text-sm font-medium rounded-md ${
                      currentPage === 1
                        ? "text-gray-400 bg-gray-100 cursor-not-allowed dark:bg-gray-700 dark:text-gray-600"
                        : "text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-700"
                    }`}
                  >
                    ← Previous
                  </button>

                  {/* Page Numbers */}
                  <div className="flex items-center space-x-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNumber;
                      if (totalPages <= 5) {
                        pageNumber = i + 1;
                      } else if (currentPage <= 3) {
                        pageNumber = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNumber = totalPages - 4 + i;
                      } else {
                        pageNumber = currentPage - 2 + i;
                      }

                      return (
                        <button
                          key={pageNumber}
                          onClick={() => goToPage(pageNumber)}
                          className={`px-3 py-2 text-sm font-medium rounded-md ${
                            currentPage === pageNumber
                              ? "text-white bg-red-600 hover:bg-red-700"
                              : "text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-700"
                          }`}
                        >
                          {pageNumber}
                        </button>
                      );
                    })}
                  </div>

                  {/* Next Button */}
                  <button
                    onClick={goToNextPage}
                    disabled={currentPage === totalPages}
                    className={`px-3 py-2 text-sm font-medium rounded-md ${
                      currentPage === totalPages
                        ? "text-gray-400 bg-gray-100 cursor-not-allowed dark:bg-gray-700 dark:text-gray-600"
                        : "text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-700"
                    }`}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            <div className="text-4xl mb-2">✅</div>
            <p>No failed login attempts found</p>
            <p className="text-sm">All systems are running smoothly</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ApexChart;
