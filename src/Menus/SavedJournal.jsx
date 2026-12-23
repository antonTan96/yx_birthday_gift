import React, { cache, useEffect, useState } from "react";
import { ArrowBackRounded } from "@mui/icons-material";
import { Button, Paper, Table, TableCell, TableContainer, TableHead, TableRow, TableBody, TableFooter, TablePagination } from "@mui/material";
import { invoke } from "@tauri-apps/api/core";


function SavedThoughts() {

  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [thoughts, setThoughts] = useState([]);
  const [cachedPages, setCachedPages] = useState([]);
  console.log(thoughts)
  useEffect(() => {
    if (cachedPages.includes(page)) return;
    invoke("get_thoughts", { start: page * 10, end: (page + 2) * 10 }).then((response) => {

      setThoughts((prev) => {
        let incomingIds = new Set(response.map((ele) => ele.id))
        let newArr = [...prev]
        newArr = newArr.filter((ele) => !incomingIds.has(ele.id)).concat(response)
        newArr.sort((a, b) => a.id - b.id)
        return newArr
      });
    })
    setCachedPages((prev) => [...prev, page]);
  }, [page]);

  useEffect(() => {
    invoke("get_data_file_path", { path: "./thoughts" }).then((response) => {
      invoke("get_num_files", { dir: response }).then((response) => {
        setTotal(response);

      })
    })
  }, [])

  return (
    <div>
      <Button
        component="span"
        style={{ color: "black" }}
        onClick={() => window.history.back()}
        startIcon={<ArrowBackRounded />}>
      </Button>
      <TableContainer component={Paper}>
        <Table sx={{ tableLayout: "fixed", backgroundColor: "rgba(255,255,255,0.1)" }}>

          <TableRow>
            <TablePagination
              rowsPerPageOptions={[]}
              count={total}
              rowsPerPage={10}
              page={page}
              onPageChange={(event, number) => { setPage(number) }}
            />
          </TableRow>

        </Table>
        <Table sx={{ tableLayout: "fixed", backgroundColor: "rgba(255,255,255,0.1)" }}>

          <TableHead>
            <TableRow>
              <TableCell sx={{ width: "20%" }}>Time</TableCell>
              <TableCell sx={{ width: "68%", wordWrap: "break-word", whiteSpace: "normal" }}>
                Thought
              </TableCell>
              <TableCell sx={{ width: "12%", paddingLeft: "30px" }}>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {thoughts.slice(page * 10, (page + 1) * 10).map((thought, idx) => (
              <TableRow key={thought.time}>
                <TableCell>{thought.time}</TableCell>
                <TableCell
                  sx={{
                    whiteSpace: "normal", // Ensure text wraps
                    wordWrap: "break-word", // Break long words
                    overflowWrap: "break-word", // Ensure long words wrap properly
                  }}
                >
                  {thought.content.split("\n").map((line, index) => (
                    <div key={index}>{line}</div>
                  ))}
                </TableCell>
                <TableCell sx={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Button onClick={(e) => {
                    thought.content = "AAAAAA"
                    setThoughts([...thoughts])
                  }}>Edit</Button>
                  <Button onClick={() => {
                    invoke("delete_thought", { id: thought.id })
                    setThoughts(thoughts.filter((element) => element.id !== thought.id))
                    setTotal(total - 1)

                  }}>Delete</Button>
                </TableCell>
              </TableRow>
            ))}
            <TableRow>
              <TablePagination
                rowsPerPageOptions={[]}
                count={total}
                rowsPerPage={10}
                page={page}
                onPageChange={(event, number) => { setPage(number) }}
              />
            </TableRow>
          </TableBody>

        </Table>
      </TableContainer>
    </div>
  );
}

export default SavedThoughts;