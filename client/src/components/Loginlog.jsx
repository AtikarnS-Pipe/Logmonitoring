import React from "react";
import ReactApexChart from "react-apexcharts";

const ApexChart = () => {
  const [state, setState] = React.useState({
    series: [
      {
        data: [540, 470, 448, 430, 400],
      },
    ],
    options: {
      chart: {
        type: "bar",
        height: 350,
      },
      colors: ["#e20505"],
      plotOptions: {
        bar: {
          borderRadius: 8,
          borderRadiusApplication: "end",   // 👈 โค้งเฉพาะขวา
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
          "MICROSOFT_SSO",
          "VERIFICATION_LOCAL_LOGIN",
          "CLOUDFLARE_CHECK",
          "DETECT_WORD_VERIFICATION",
          "INITIALIZING",
        ],
      },
    },
  });

  return (
    <div id="chart">
      <h4 className="text-xl font-semibold flex justify-center my-5">
        Top 5 Most Frequent System Errors (month)
      </h4>
      <ReactApexChart
        options={state.options}
        series={state.series}
        type="bar"
        height={350}
      />
    </div>
  );
};

export default ApexChart;
