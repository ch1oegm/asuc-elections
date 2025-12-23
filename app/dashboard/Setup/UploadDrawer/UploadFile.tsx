"use client";

import { createClient } from "@/utils/supabase/client";
import { useState } from "react";
import { Input } from "../../../../components/ui/input";
import { Button } from "../../../../components/ui/button";

interface IProps {
    setFilelist: (f: any[] | null) => void;
}

const UploadFile = ({ setFilelist }: IProps) => {
    const supabase = createClient();

    const [filename, setFilename] = useState("");
    const [filebody, setFilebody] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isUploadSuccess, setIsUploadSuccess] = useState(0); // 1: success; 2: error
    const [uploadedName, setUploadedName] = useState("");
    const [uploadError, setUploadError] = useState("");


    const handleUploadFile = async () => {
        setIsLoading(true);
        setIsUploadSuccess(0);
        setUploadError("");
        setUploadedName("");
      
        try {
          const cleanName = filename.trim();
          if (cleanName.length === 0) {
            alert("Please enter filename!");
            return;
          }
      
          if (!filebody) {
            alert("Please select a CSV file!");
            return;
          }
      
          // Safari can report CSV as application/vnd.ms-excel or even empty
          const isCsv =
            filebody.type === "text/csv" ||
            filebody.type === "application/vnd.ms-excel" ||
            filebody.name.toLowerCase().endsWith(".csv");
      
          if (!isCsv) {
            alert("Please select a CSV file!");
            return;
          }
      
          // Ensure base ends with .csv
          const baseName = cleanName.toLowerCase().endsWith(".csv")
            ? cleanName
            : `${cleanName}.csv`;
      
          // Auto-unique object name: prefix + timestamp + random suffix
          const ts = new Date().toISOString().replace(/[:.]/g, "-");
          const rand = Math.random().toString(36).slice(2, 8);
          const objectName = `${ts}-${rand}-${baseName}`;
      
          // 1) Upload to bucket
          const { data, error } = await supabase.storage
            .from("electionresults")
            .upload(objectName, filebody, {
              cacheControl: "3600",
              upsert: false, // not needed anymore because we make it unique
            });
      
          if (error) {
            console.error("Storage upload error:", error);
            setUploadError(error.message ?? "Storage upload failed");
            setIsUploadSuccess(2);
            return;
          }
      
          // 2) Insert to table
          const { error: err } = await supabase
            .from("permissions")
            .insert({ filename: objectName });
      
          if (err) {
            console.error("Permissions insert error:", err);
            setUploadError(err.message ?? "Database insert failed");
            setIsUploadSuccess(2);
            return;
          }
      
        setUploadedName(objectName);
        setIsUploadSuccess(1);
        getFiles();
        } finally {
          setIsLoading(false);
        }
      };

    const getFiles = async () => {
        const { data, error } = await supabase.storage
            .from("electionresults")
            .list("", {
                limit: 100,
                offset: 0,
                sortBy: { column: "name", order: "asc" },
            });

        setFilelist(data);
    };

    return (
        <div className="w-full flex flex-col items-center justify-center gap-y-4">
            <div className="w-full md:w-1/2 flex flex-col items-center justify-center gap-y-2">
                <Input
                    type="text"
                    placeholder="Enter filename..."
                    onChange={(e) => setFilename(e.currentTarget.value)}
                />
                <Input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(e) =>
                        e.target.files && setFilebody(e.target.files[0])
                    }
                />
                {isUploadSuccess === 1 && (
                    <p className="text-green-400">
                        Uploaded as {uploadedName}
                    </p>
                )}
                {isUploadSuccess === 2 && (
                    <p className="text-red-400">
                        Upload failed: {uploadError}
                    </p>
                )}
                <Button
                    onClick={() => handleUploadFile()}
                    disabled={isLoading}
                    className="w-[200px]"
                >
                    {!isLoading ? "Upload" : "Uploading..."}
                </Button>
            </div>
        </div>
    );
};

export default UploadFile;
