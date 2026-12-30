import React from "react";

interface DonutChartProps {
  helmet: number;  // Safe events
  gloves: number;
  vest: number;
  size?: number;   // diameter of chart
}

const DonutChart: React.FC<DonutChartProps> = ({
  helmet,
  gloves,
  vest,
  size = 128,
}) => {
  const radius = size / 2;
  const strokeWidth = 12;
  const circumference = 2 * Math.PI * radius;

  const total = helmet + gloves + vest;

  const sliceLength = (value: number) => (value / total) * circumference;

  const helmetLength = sliceLength(helmet);
  const glovesLength = sliceLength(gloves);
  const vestLength = sliceLength(vest);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg className="w-full h-full rotate-[-90deg]">
        {/* Background */}
        <circle
          cx={radius}
          cy={radius}
          r={radius}
          fill="transparent"
          stroke="#e5e7eb"
          strokeWidth={strokeWidth}
        />

        {/* Helmet / Safe slice */}
        {helmet > 0 && (
          <circle
            cx={radius}
            cy={radius}
            r={radius}
            fill="transparent"
            stroke="#0a41a1"
            strokeWidth={strokeWidth}
            strokeDasharray={helmetLength}
            strokeDashoffset={0}
            strokeLinecap="round"
          />
        )}

        {/* Gloves slice */}
        {gloves > 0 && (
          <circle
            cx={radius}
            cy={radius}
            r={radius}
            fill="transparent"
            stroke="#ff0000"
            strokeWidth={strokeWidth}
            strokeDasharray={glovesLength}
            strokeDashoffset={-(helmetLength)}
            strokeLinecap="round"
          />
        )}

        {/* Vest slice */}
        {vest > 0 && (
          <circle
            cx={radius}
            cy={radius}
            r={radius}
            fill="transparent"
            stroke="#ffc107"
            strokeWidth={strokeWidth}
            strokeDasharray={vestLength}
            strokeDashoffset={-(helmetLength + glovesLength)}
            strokeLinecap="round"
          />
        )}
      </svg>

      {/* Center total */}
      <div className="absolute inset-0 flex items-center justify-center font-bold text-lg">
        {total} LOGS
      </div>
    </div>
  );
};

export default DonutChart;
